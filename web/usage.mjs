// Estimate UTF-8 JSONB text size, including PostgreSQL separator spaces.
export const PLANNER_LIMIT=1000000;
export function plannerUsage(data){
 const json=JSON.stringify(data);let text='',quoted=false,escaped=false;
 for(const char of json){text+=char;if(quoted){if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char==='"')quoted=false;}else if(char==='"')quoted=true;else if(char===','||char===':')text+=' ';}
 const bytes=new TextEncoder().encode(text).length;
 return {bytes,limit:PLANNER_LIMIT,percent:bytes/PLANNER_LIMIT*100};
}
