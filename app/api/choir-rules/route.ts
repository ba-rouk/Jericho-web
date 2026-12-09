import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";

export const dynamic="force-dynamic";

export async function GET(){
 try{
  const supabase=await createClient();
  const {data,error}=await supabase.from("choir_rules")
   .select("id,title,body,sort_order")
   .eq("is_active",true)
   .order("sort_order",{ascending:true})
   .order("created_at",{ascending:true});
  if(error)throw error;
  return NextResponse.json({rules:data??[]},{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("Public choir rules could not be loaded:",error);
  return NextResponse.json({error:"Choir rules are temporarily unavailable."},{status:500,headers:{"Cache-Control":"no-store"}});
 }
}
