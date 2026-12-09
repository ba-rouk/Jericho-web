import {NextResponse} from "next/server";
import {lookup} from "node:dns/promises";
import {isIP} from "node:net";
import https from "node:https";
import {createClient} from "@/lib/supabase/server";

export const runtime="nodejs";
const MAX_IMAGE_BYTES=15*1024*1024;
const IMAGE_TYPES:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","image/gif":"gif"};

function isPrivateAddress(address:string){
 const family=isIP(address);
 if(family===4){
  const p=address.split(".").map(Number);const [a,b]=p;
  return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19));
 }
 const value=address.toLowerCase();
 if(family===6){
  if(value==="::"||value==="::1"||value.startsWith("fc")||value.startsWith("fd")||value.startsWith("fe8")||value.startsWith("fe9")||value.startsWith("fea")||value.startsWith("feb")||value.startsWith("ff"))return true;
  if(value.startsWith("::ffff:")){
   const mapped=value.slice(7);
   if(isIP(mapped)===4)return isPrivateAddress(mapped);
  }
 }
 return family===0;
}

async function fetchRemoteImage(input:string,redirects=0):Promise<{buffer:Buffer;contentType:string;extension:string}>{
 if(redirects>3)throw new Error("Too many image redirects.");
 let url:URL;
 try{url=new URL(input);}catch{throw new Error("One of the image URLs is invalid.");}
 if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443"))throw new Error("Only public HTTPS image URLs are accepted.");
 const addresses=await lookup(url.hostname,{all:true,verbatim:true});
 const publicAddress=addresses.find(record=>!isPrivateAddress(record.address));
 if(!publicAddress||addresses.some(record=>isPrivateAddress(record.address)))throw new Error("The image host is not a public internet address.");

 const response=await new Promise<{status:number;location:string|null;buffer:Buffer;contentType:string}>((resolve,reject)=>{
  const request=https.request({
   hostname:url.hostname,port:443,path:url.pathname+url.search,method:"GET",servername:url.hostname,
   headers:{"User-Agent":"JerichoGalleryImporter/1.0","Accept":"image/jpeg,image/png,image/webp,image/avif,image/gif"},
   lookup:((_hostname:string,_options:unknown,callback:(error:NodeJS.ErrnoException|null,address:string,family:number)=>void)=>callback(null,publicAddress.address,publicAddress.family)) as never
  },incoming=>{
   const status=incoming.statusCode||0;
   if(status>=300&&status<400&&incoming.headers.location){const location=new URL(incoming.headers.location,url).toString();incoming.resume();resolve({status,location,buffer:Buffer.alloc(0),contentType:""});return;}
   if(status<200||status>=300){incoming.resume();reject(new Error("The image server did not return a successful response."));return;}
   const contentType=String(incoming.headers["content-type"]||"").split(";")[0].trim().toLowerCase();
   if(!IMAGE_TYPES[contentType]){incoming.resume();reject(new Error("The URL does not point directly to a supported image file."));return;}
   const declaredSize=Number(incoming.headers["content-length"]||0);
   if(declaredSize>MAX_IMAGE_BYTES){incoming.resume();reject(new Error("An imported image exceeds the 15 MB limit."));return;}
   const chunks:Buffer[]=[];let size=0;
   incoming.on("data",(chunk:Buffer)=>{size+=chunk.length;if(size>MAX_IMAGE_BYTES){request.destroy(new Error("An imported image exceeds the 15 MB limit."));return;}chunks.push(chunk);});
   incoming.on("end",()=>resolve({status,location:null,buffer:Buffer.concat(chunks),contentType}));
   incoming.on("error",reject);
  });
  request.setTimeout(12000,()=>request.destroy(new Error("Image download timed out.")));
  request.on("error",reject);request.end();
 });
 if(response.location)return fetchRemoteImage(response.location,redirects+1);
 return {buffer:response.buffer,contentType:response.contentType,extension:IMAGE_TYPES[response.contentType]};
}

export async function POST(request:Request){
 try{
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:"Sign in to import gallery photos."},{status:401});
  const {data:roleRows,error:roleError}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id);
  if(roleError)throw roleError;
  const canManage=(roleRows??[]).some(row=>["manager","vice_chairperson","publicity_media"].includes(row.role_name))||user.email?.toLowerCase()==="jerichobreakersrw@gmail.com";
  if(!canManage)return NextResponse.json({error:"You do not have permission to import gallery photos."},{status:403});

  const body=await request.json();
  const albumId=typeof body.albumId==="string"?body.albumId:"";
  const urls:string[]=Array.isArray(body.urls)?body.urls.filter((value:unknown):value is string=>typeof value==="string").map((value:string)=>value.trim()).filter(Boolean):[];
  if(!albumId)return NextResponse.json({error:"Choose an album first."},{status:400});
  if(!urls.length||urls.length>20)return NextResponse.json({error:"Provide between 1 and 20 direct image URLs."},{status:400});
  const {data:album,error:albumError}=await supabase.from("gallery_albums").select("id,visibility").eq("id",albumId).maybeSingle();
  if(albumError)throw albumError;
  if(!album)return NextResponse.json({error:"The selected album is unavailable."},{status:404});
  const visibility=album.visibility==="members"?"members":"public";
  const bucket=visibility==="members"?"jericho-member-gallery":"jericho-public-gallery";
  const {data:lastPhoto}=await supabase.from("gallery_photos").select("sort_order").eq("album_id",albumId).order("sort_order",{ascending:false}).limit(1).maybeSingle();
  let nextOrder=(lastPhoto?.sort_order??-1)+1;

  let uploaded=0;let firstImportedPath:string|null=null;const failures:string[]=[];
  for(let index=0;index<urls.length;index+=3){
   const batch=await Promise.allSettled(urls.slice(index,index+3).map(async(url:string,offset:number)=>{
    const image=await fetchRemoteImage(url);
    const path=`albums/${albumId}/import-${Date.now()}-${index+offset}.${image.extension}`;
    const {error:storageError}=await supabase.storage.from(bucket).upload(path,new Uint8Array(image.buffer),{upsert:false,contentType:image.contentType});
    if(storageError)throw storageError;
    const {error:rowError}=await supabase.from("gallery_photos").insert({album_id:albumId,media_url:path,visibility,is_published:true,sort_order:nextOrder++,uploaded_by:user.id});
    if(rowError){await supabase.storage.from(bucket).remove([path]);throw rowError;}
    if(!firstImportedPath)firstImportedPath=path;
    uploaded++;
   }));
   for(const item of batch)if(item.status==="rejected")failures.push(item.reason instanceof Error?item.reason.message:"An image URL could not be imported.");
  }
  if(firstImportedPath)await supabase.from("gallery_albums").update({cover_url:firstImportedPath}).eq("id",albumId).is("cover_url",null);
  return NextResponse.json({uploaded,failed:failures.length,errors:failures.slice(0,5)});
 }catch(error){
  console.error("Gallery URL import failed:",error);
  return NextResponse.json({error:error instanceof Error?error.message:"Image URLs could not be imported."},{status:500});
 }
}
