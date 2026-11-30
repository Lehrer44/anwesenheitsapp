import {countPattern,type Status} from './model';

export const statusArabic:Record<Status,string>={anwesend:'حضور',abwesend:'غياب',entschuldigt:'اعتذار'};

/** Arabic label above the German one, optionally followed by the reported number. */
export default function StatusLabel({status,count}:{status:Status,count?:string}){
 return <span className="status-label"><span className="status-label-ar" lang="ar" dir="rtl">{statusArabic[status]}</span><span className="status-label-de">{status}</span>{count&&countPattern.test(count)&&<span className="status-label-count">{count}</span>}</span>;
}
