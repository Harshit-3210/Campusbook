export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const addDays=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
export const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
export const moment=(d,t)=>new Date(`${d}T${t}:00+07:00`);
export const overlap=(a,b)=>a.start<b.end&&a.end>b.start;
export const slotError=(d,s,e)=>!validDate(d)||!validTime(s)||!validTime(e)||s>=e?'Enter a valid date and time range.':moment(d,s)<=new Date()?'Choose a future time.':null;
export function bookingError(b,f){return slotError(b.date,b.start,b.end)|| (f.status!=='Available'?'Facility is not available.':b.date>addDays(today(),f.bookingWindow)?'Outside the booking window.':b.start<f.openTime||b.end>f.closeTime?'Outside facility opening hours.':minutes(b.end)-minutes(b.start)>f.maxDuration*60?'Maximum duration exceeded.':!Number.isInteger(b.attendees)||b.attendees<1||b.attendees>f.capacity?'Attendees must be within facility capacity.':!b.purpose?.trim()?'Purpose is required.':null)}
