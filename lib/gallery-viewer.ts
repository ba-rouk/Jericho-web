export function getNextGalleryPhotoIndex(current:number,delta:number,total:number):number{
 if(total<=0)return -1;
 return Math.max(0,Math.min(total-1,current+delta));
}

export function getGallerySwipeDelta(startX:number,endX:number,threshold=48):-1|0|1{
 const distance=endX-startX;
 if(Math.abs(distance)<threshold)return 0;
 return distance<0?1:-1;
}
