import "dotenv/config";
import {createClient} from "@supabase/supabase-js";
import sharp from "sharp";
import type {SupabaseClient} from "@supabase/supabase-js";

const SUPABASE_URL=process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!SUPABASE_URL||!SERVICE_ROLE_KEY){
 throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running this migration.");
}

const supabase=createClient(SUPABASE_URL,SERVICE_ROLE_KEY,{
 auth:{autoRefreshToken:false,persistSession:false},
});
const MAX_PIXELS=100_000_000;

type StorageReference={bucket:string;path:string;wasUrl:boolean};
type Result={standardPath:string;thumbnailPath:string;width:number;height:number;animated:boolean};

function parseStorageReference(value:string,defaultBucket?:string):StorageReference|null{
 const input=value.trim();
 const match=input.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);
 if(match){
  const bucket=decodeURIComponent(match[1]);
  const path=decodeURIComponent(match[2].split("?")[0]);
  return {bucket,path,wasUrl:true};
 }
 if(defaultBucket&&input&&!/^https?:\/\//i.test(input)){
  return {bucket:defaultBucket,path:input.replace(/^\/+/, ""),wasUrl:false};
 }
 return null;
}

function isHeic(buffer:Buffer):boolean{
 if(buffer.length<16||buffer.toString("ascii",4,8)!=="ftyp")return false;
 return /heic|heix|hevc|hevx|mif1|msf1/i.test(buffer.toString("ascii",8,16));
}

async function decodeUnsupportedFormat(input:Buffer):Promise<Buffer>{
 if(isHeic(input)){
  const mod=await import("heic-convert");
  const convert=(mod.default??mod) as unknown as (options:{buffer:Buffer;format:"JPEG";quality:number})=>Promise<Buffer|Uint8Array>;
  return Buffer.from(await convert({buffer:input,format:"JPEG",quality:0.96}));
 }

 const mod=await import("libraw-wasm");
 const LibRaw=mod.default as unknown as new()=> {
  open(data:Uint8Array,settings?:Record<string,unknown>):Promise<void>;
  imageData():Promise<{width:number;height:number;data:Uint8Array}>;
  dispose():void;
 };
 const decoder=new LibRaw();
 try{
  await decoder.open(new Uint8Array(input));
  const frame=await decoder.imageData();
  if(!frame.width||!frame.height||!frame.data||frame.data.length<frame.width*frame.height*3){
   throw new Error("RAW decoder returned invalid pixel data.");
  }
  return await sharp(Buffer.from(frame.data),{
   raw:{width:frame.width,height:frame.height,channels:3},
   limitInputPixels:MAX_PIXELS,
  }).jpeg({quality:94}).toBuffer();
 }finally{
  decoder.dispose();
 }
}

async function normalizeInput(input:Buffer):Promise<Buffer>{
 try{
  await sharp(input,{animated:true,limitInputPixels:MAX_PIXELS}).metadata();
  return input;
 }catch{
  return decodeUnsupportedFormat(input);
 }
}

async function makeVariants(input:Buffer):Promise<{standard:Buffer;thumbnail:Buffer;width:number;height:number;animated:boolean}>{
 const decoded=await normalizeInput(input);
 const metadata=await sharp(decoded,{animated:true,limitInputPixels:MAX_PIXELS}).metadata();
 if(!metadata.width||!metadata.height)throw new Error("Image metadata is missing.");
 const standard=await sharp(decoded,{animated:true,limitInputPixels:MAX_PIXELS})
  .rotate()
  .resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true})
  .webp({quality:82,effort:5})
  .toBuffer();
 const thumbnail=await sharp(decoded,{animated:true,limitInputPixels:MAX_PIXELS})
  .rotate()
  .resize({width:400,height:400,fit:"inside",withoutEnlargement:true})
  .webp({quality:76,effort:4})
  .toBuffer();
 const standardMeta=await sharp(standard).metadata();
 return {
  standard,thumbnail,
  width:standardMeta.width??0,
  height:standardMeta.height??0,
  animated:(metadata.pages??1)>1,
 };
}

function optimizedPaths(originalPath:string){
 const lastSlash=originalPath.lastIndexOf("/");
 const directory=lastSlash>=0?originalPath.slice(0,lastSlash+1):"";
 const filename=lastSlash>=0?originalPath.slice(lastSlash+1):originalPath;
 const stem=filename.replace(/\.[^.]+$/,"")||filename;
 const optimized=directory+stem+".optimized.webp";
 return {standardPath:optimized,thumbnailPath:optimized.replace(/\.webp$/i,".thumb.webp")};
}

async function storageObjectExists(client:SupabaseClient,bucket:string,path:string){
 const {data,error}=await client.storage.from(bucket).download(path);
 return !error&&Boolean(data);
}

async function backupOriginal(client:SupabaseClient,bucket:string,path:string,input:Buffer){
 const backupPath=bucket+"/"+path;
 if(await storageObjectExists(client,"jericho-image-originals",backupPath))return;
 const {error}=await client.storage.from("jericho-image-originals").upload(backupPath,input,{
  contentType:"application/octet-stream",
  cacheControl:"31536000",
  upsert:false,
 });
 if(error){
  // A concurrent/repeated run may have written the same backup already.
  if(!(await storageObjectExists(client,"jericho-image-originals",backupPath)))throw error;
 }
}

async function optimizeObject(client:SupabaseClient,ref:StorageReference):Promise<Result|null>{
 if(ref.path.endsWith(".thumb.webp"))return null;

 // New uploads already use this pair. A migration-created pair uses the
 // ".optimized.webp" suffix. Return the existing paths so a previous run
 // interrupted before its database update can still finish that update.
 if(ref.path.endsWith(".optimized.webp")){
  return {
   standardPath:ref.path,
   thumbnailPath:ref.path.replace(/\\.optimized\\.webp$/i,".optimized.thumb.webp"),
   width:0,height:0,animated:false
  };
 }
 const currentThumb=ref.path.replace(/\\.webp$/i,".thumb.webp");
 if(ref.path.endsWith(".webp")&&await storageObjectExists(client,ref.bucket,currentThumb)){
  return {standardPath:ref.path,thumbnailPath:currentThumb,width:0,height:0,animated:false};
 }

 const {standardPath,thumbnailPath}=optimizedPaths(ref.path);
 if(await storageObjectExists(client,ref.bucket,thumbnailPath)){
  return {standardPath,thumbnailPath,width:0,height:0,animated:false};
 }

 const {data:file,error:downloadError}=await client.storage.from(ref.bucket).download(ref.path);
 if(downloadError||!file)throw downloadError??new Error("Original image could not be downloaded.");
 const input=Buffer.from(await file.arrayBuffer());

 await backupOriginal(client,ref.bucket,ref.path,input);
 const variants=await makeVariants(input);
 const storage=client.storage.from(ref.bucket);

 const {error:standardError}=await storage.upload(standardPath,variants.standard,{
  contentType:"image/webp",cacheControl:"31536000",upsert:true,
 });
 if(standardError)throw standardError;
 const {error:thumbError}=await storage.upload(thumbnailPath,variants.thumbnail,{
  contentType:"image/webp",cacheControl:"31536000",upsert:true,
 });
 if(thumbError)throw thumbError;

 return {standardPath,thumbnailPath,width:variants.width,height:variants.height,animated:variants.animated};
}

async function migrateProfileAvatars(){
 const {data:rows,error}=await supabase.from("profiles").select("id,avatar_url,avatar_thumb_url").not("avatar_url","is",null);
 if(error)throw error;
 for(const row of rows??[]){
  const ref=parseStorageReference(row.avatar_url,"jericho-avatars");
  if(!ref)continue;
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const avatar=supabase.storage.from(ref.bucket).getPublicUrl(result.standardPath).data.publicUrl;
   const thumb=supabase.storage.from(ref.bucket).getPublicUrl(result.thumbnailPath).data.publicUrl;
   const {error:updateError}=await supabase.from("profiles").update({avatar_url:avatar,avatar_thumb_url:thumb}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("profile avatar",row.id,"->",result.standardPath);
  }catch(error){console.error("profile avatar failed",row.id,error);}
 }
}

async function migrateGalleryPhotos(){
 const {data:rows,error}=await supabase.from("gallery_photos").select("id,media_url,visibility");
 if(error)throw error;
 for(const row of rows??[]){
  const bucket=row.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
  const ref=parseStorageReference(row.media_url,bucket);
  if(!ref)continue;
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const {error:updateError}=await supabase.from("gallery_photos").update({media_url:result.standardPath}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("gallery photo",row.id,"->",result.standardPath);
  }catch(error){console.error("gallery photo failed",row.id,error);}
 }
}

async function migrateLegacyGalleryItems(){
 const {data:rows,error}=await supabase.from("gallery_items").select("id,media_url,visibility,media_type");
 if(error)throw error;
 for(const row of rows??[]){
  if(row.media_type!=="image")continue;
  const bucket=row.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
  const ref=parseStorageReference(row.media_url,bucket);
  if(!ref)continue;
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const {error:updateError}=await supabase.from("gallery_items").update({media_url:result.standardPath}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("legacy gallery item",row.id,"->",result.standardPath);
  }catch(error){console.error("legacy gallery item failed",row.id,error);}
 }
}

async function migrateAlbumCovers(){
 const {data:rows,error}=await supabase.from("gallery_albums").select("id,cover_url,visibility").not("cover_url","is",null);
 if(error)throw error;
 for(const row of rows??[]){
  const bucket=row.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
  const ref=parseStorageReference(row.cover_url,bucket);
  if(!ref)continue;
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const {error:updateError}=await supabase.from("gallery_albums").update({cover_url:result.standardPath}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("album cover",row.id,"->",result.standardPath);
  }catch(error){console.error("album cover failed",row.id,error);}
 }
}

async function migrateSongSheetImages(){
 const {data:rows,error}=await supabase.from("choir_songs").select("id,sheet_path").not("sheet_path","is",null);
 if(error)throw error;
 const imageExtensions=/\\.(jpg|jpeg|png|gif|webp|avif|heic|heif|bmp|tif|tiff|svg|ico|dng|cr2|cr3|nef|arw|orf|rw2|raf|pef|srw|x3f)$/i;
 for(const row of rows??[]){
  const value=String(row.sheet_path||"");
  if(!imageExtensions.test(value))continue;
  const ref=parseStorageReference(value,"jericho-music");
  if(!ref)continue;
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const {error:updateError}=await supabase.from("choir_songs").update({sheet_path:result.standardPath}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("repertoire image",row.id,"->",result.standardPath);
  }catch(error){console.error("repertoire image failed",row.id,error);}
 }
}

async function migrateEventCovers(){
 const {data:rows,error}=await supabase.from("events").select("id,cover_image_url").not("cover_image_url","is",null);
 if(error)throw error;
 for(const row of rows??[]){
  const ref=parseStorageReference(row.cover_image_url);
  if(!ref)continue; // External event artwork is not stored in Supabase Storage.
  try{
   const result=await optimizeObject(supabase,ref);
   if(!result)continue;
   const nextUrl=supabase.storage.from(ref.bucket).getPublicUrl(result.standardPath).data.publicUrl;
   const {error:updateError}=await supabase.from("events").update({cover_image_url:nextUrl}).eq("id",row.id);
   if(updateError)throw updateError;
   console.log("event cover",row.id,"->",result.standardPath);
  }catch(error){console.error("event cover failed",row.id,error);}
 }
}

async function main(){
 console.log("Starting Jericho image migration. Originals will be backed up and never deleted.");
 await migrateProfileAvatars();
 await migrateGalleryPhotos();
 await migrateLegacyGalleryItems();
 await migrateAlbumCovers();
 await migrateEventCovers();
 await migrateSongSheetImages();
 console.log("Image migration complete. Review the failed-item messages above before removing any originals.");
}

void main().catch(error=>{
 console.error("Image migration aborted:",error);
 process.exitCode=1;
});
