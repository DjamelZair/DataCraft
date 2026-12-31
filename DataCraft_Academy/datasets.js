/* Practice datasets. All people, accounts and results are generated: nothing here is real data.
   build(seed) is deterministic. Seed 1 is what learners see; seed 2 has the same tables with
   different rows and is only used to check that an answer works in general. */
(function(root){
function rng(seed){let a=(seed*2654435761)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const tools=seed=>{const r=rng(seed);const int=(a,b)=>a+Math.floor(r()*(b-a+1));return {r,int,pick:a=>a[int(0,a.length-1)],chance:p=>r()<p,
 weighted:o=>{let x=r();for(const [k,p] of o){if((x-=p)<0)return k}return o[0][0]}}};
const DAY=86400000,base=Date.UTC(2026,0,1);
const day=n=>new Date(base+n*DAY).toISOString().slice(0,10);
const stamp=(n,min)=>new Date(base+n*DAY+min*60000).toISOString().slice(0,19).replace('T',' ');
const q=v=>v===null?'NULL':typeof v==='number'?String(v):"'"+String(v).replace(/'/g,"''")+"'";
const insert=(t,rows)=>{let out='';for(let i=0;i<rows.length;i+=400)out+='INSERT INTO '+t+' VALUES '+rows.slice(i,i+400).map(r=>'('+r.map(q).join(',')+')').join(',')+';\n';return out};

function banking(seed){
 const {int,pick,chance,weighted}=tools(seed*101);
 const first=['Noor','Sam','Alex','Robin','Jules','Kim','Yara','Milan','Sanne','Emre','Lotte','Finn','Aya','Bram','Ines','Tariq'],last=['Bakker','Visser','Yilmaz','Peeters','Schmidt','Mulder','Amrani','Dubois','Smit','Kaya'];
 const clients=[],accounts=[],payments=[],reviews=[];let a=1000+seed*7,p=50000+seed*13,k=1;
 for(let i=1;i<=90;i++){
  const id=200+i,joined=int(-900,120);
  clients.push([id,pick(first)+' '+pick(last),weighted([['Retail',.6],['Business',.28],['Private',.12]]),weighted([['NL',.6],['BE',.15],['DE',.15],['FR',.1]]),day(joined),chance(.1)?null:weighted([['Low',.6],['Medium',.28],['High',.12]])]);
  const n=chance(.08)?0:int(1,3);
  for(let j=0;j<n;j++){
   const opened=joined+int(0,60),closed=chance(.15)?int(Math.max(opened+20,150),320):null,acc=++a;
   accounts.push([acc,id,weighted([['Current',.6],['Savings',.28],['Credit',.12]]),day(opened),closed===null?null:day(closed)]);
   const count=chance(.12)?0:int(3,18);
   for(let m=0;m<count;m++){
    const d=int(Math.max(opened,0),closed===null?330:closed),amt=(chance(.35)?1:-1)*Math.round((chance(.08)?int(1000,9000):int(5,600))*100+int(0,99))/100;
    const row=[++p,acc,stamp(d,int(420,1300)),amt,weighted([['Card',.45],['Online',.35],['ATM',.12],['Branch',.08]]),weighted([['Settled',.88],['Pending',.07],['Reversed',.05]]),chance(.12)?null:weighted([['NL',.7],['BE',.1],['DE',.1],['US',.06],['GB',.04]])];
    payments.push(row);
    if(chance(.025))payments.push([++p,acc,row[2].slice(0,11)+'23:'+int(10,59)+':00',amt,row[4],'Settled',row[6]]);
    if(chance(.008))payments.push([++p,acc,stamp(opened-int(2,9),600),amt,row[4],'Settled',row[6]]);
   }
  }
  for(let y=0,c=int(0,3);y<c;y++){const due=int(0,330),done=chance(.25)?null:due+int(-25,40);reviews.push([k++,id,day(due),done===null?null:day(done),done===null?null:weighted([['Approved',.8],['Escalated',.15],['Exit',.05]])])}
 }
 for(let i=payments.length-1;i>0;i--){const j=int(0,i);[payments[i],payments[j]]=[payments[j],payments[i]]}
 return `CREATE TABLE clients(client_id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, segment TEXT NOT NULL, country TEXT NOT NULL, onboarded_on DATE NOT NULL, risk_rating TEXT);
CREATE TABLE accounts(account_id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(client_id), account_type TEXT NOT NULL, opened_on DATE NOT NULL, closed_on DATE);
CREATE TABLE payments(payment_id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(account_id), booked_at TIMESTAMP NOT NULL, amount DECIMAL(12,2) NOT NULL, channel TEXT NOT NULL, status TEXT NOT NULL, counterparty_country TEXT);
CREATE TABLE kyc_reviews(review_id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(client_id), due_on DATE NOT NULL, completed_on DATE, outcome TEXT);
`+insert('clients',clients)+insert('accounts',accounts)+insert('payments',payments)+insert('kyc_reviews',reviews);
}

function hospital(seed,engine){
 const {r,int,pick,chance,weighted}=tools(seed*211);
 const wards=[[1,'A1','Cardiology',24],[2,'A2','Pulmonology',20],[3,'B1','Internal medicine',32],[4,'B2','Surgery',28],[5,'C1','Neurology',18],[6,'C2','Geriatrics',22],[7,'D1','Day care',12]];
 wards.forEach(w=>w[3]+=(seed-1)*2);const used=wards.map(w=>w[0]).filter(w=>w!==(seed===1?7:3)); /* one ward never has admissions */
 const codes=['I21.4','I50.0','J18.9','J44.1','E11.9','N17.9','S72.0','I63.9','K35.8','A41.9'];
 const patients=[],adm=[],diag=[],labs=[];let ad=3000+seed*11,lr=70000+seed*17;
 for(let i=1;i<=130;i++){
  const id=500+i;
  patients.push([id,new Date(Date.UTC(int(1935,2004),int(0,11),int(1,28))).toISOString().slice(0,10),pick(['F','M']),chance(.1)?null:String(int(10,99)),day(int(-700,60))]);
  let d=int(0,150);const n=chance(.15)?0:int(1,4);
  for(let j=0;j<n&&d<330;j++){
   const start=stamp(d,int(0,1439)),stay=chance(.2)?int(120,900):int(1000,20000),open=d>300&&chance(.7),type=weighted([['Emergency',.55],['Planned',.35],['Transfer',.1]]);
   const end=open?null:new Date(Date.parse(start.replace(' ','T')+'Z')+stay*60000).toISOString().slice(0,19).replace('T',' ');
   adm.push([++ad,id,used[int(0,5)],start,end,type]);
   const c=[...new Set([pick(codes),pick(codes),pick(codes)])].slice(0,int(1,3));c.forEach((x,s)=>diag.push([ad,s+1,x,s===0?1:0]));
   if(open){if(chance(.7))break;d+=int(1,6);continue}
   d+=chance(.06)?0:Math.ceil(stay/1440)+(chance(.35)?int(1,28):int(30,120));
  }
  for(let j=0,m=int(2,11);j<m;j++){
   const t=weighted([['HBA1C',.3],['GLUC',.3],['CREA',.2],['CRP',.2]]),mg=t==='GLUC'&&chance(.25);
   let v=t==='HBA1C'?30+r()*60:t==='GLUC'?3.5+r()*12:t==='CREA'?45+r()*160:r()<.7?r()*40:60+r()*200;if(mg)v*=18;
   labs.push([++lr,id,t,stamp(int(0,330),int(360,1200)),chance(.07)?null:Math.round(v*10)/10,{HBA1C:'mmol/mol',GLUC:mg?'mg/dL':'mmol/L',CREA:'umol/L',CRP:'mg/L'}[t],weighted([['Final',.86],['Corrected',.07],['Cancelled',.07]])]);
  }
 }
 for(let i=labs.length-1;i>0;i--){const j=int(0,i);[labs[i],labs[j]]=[labs[j],labs[i]]}
 let sql=`CREATE TABLE wards(ward_id INTEGER PRIMARY KEY, ward_name TEXT NOT NULL, specialty TEXT NOT NULL, beds INTEGER NOT NULL);
CREATE TABLE patients(patient_id INTEGER PRIMARY KEY, birth_date DATE NOT NULL, sex TEXT NOT NULL, postcode_area TEXT, registered_on DATE NOT NULL);
CREATE TABLE admissions(admission_id INTEGER PRIMARY KEY, patient_id INTEGER NOT NULL REFERENCES patients(patient_id), ward_id INTEGER NOT NULL REFERENCES wards(ward_id), admitted_at TIMESTAMP NOT NULL, discharged_at TIMESTAMP, admission_type TEXT NOT NULL);
CREATE TABLE diagnoses(admission_id INTEGER NOT NULL REFERENCES admissions(admission_id), seq INTEGER NOT NULL, icd10_code TEXT NOT NULL, is_primary INTEGER NOT NULL, PRIMARY KEY(admission_id, seq));
CREATE TABLE lab_results(result_id INTEGER PRIMARY KEY, patient_id INTEGER NOT NULL REFERENCES patients(patient_id), test_code TEXT NOT NULL, taken_at TIMESTAMP NOT NULL, value_num DECIMAL(8,1), unit TEXT NOT NULL, status TEXT NOT NULL);
`+insert('wards',wards)+insert('patients',patients)+insert('admissions',adm)+insert('diagnoses',diag)+insert('lab_results',labs);
 if(engine==='postgres'){
  const obs=patients.slice(0,80).map((p,i)=>[i+1,JSON.stringify({patient:p[0],taken:day(int(0,330)),code:i%4===3?'temperature':'blood-pressure',components:i%4===3?[{name:'celsius',value:36+int(0,30)/10}]:[{name:'systolic',value:int(95,185)},{name:'diastolic',value:int(55,110)}]})]);
  sql+='CREATE TABLE observations(observation_id INTEGER PRIMARY KEY, payload JSONB NOT NULL);\n'+insert('observations',obs);
 }
 return sql;
}

/* 200,000 monitor readings, created inside DuckDB so nothing large has to be downloaded. */
function telemetry(seed){return `CREATE TABLE readings AS
SELECT (i+1)::INTEGER AS reading_id, (1+hash(i,${seed})%40)::INTEGER AS device_id,
 TIMESTAMP '2026-03-01 00:00:00'+to_seconds(CAST(i*13 AS BIGINT)) AS read_at,
 (55+hash(i,${seed},'h')%60+CASE WHEN hash(i,${seed})%40<6 THEN 25 ELSE 0 END)::INTEGER AS heart_rate,
 CASE WHEN hash(i,${seed},'n')%50=0 THEN NULL ELSE (100-hash(i//400,hash(i,${seed})%40,${seed})%9-hash(i,${seed},'s')%6)::INTEGER END AS spo2,
 (1+i//25000)::INTEGER AS batch_id
FROM range(200000) t(i);
CREATE TABLE deliveries AS
SELECT reading_id, device_id, read_at, heart_rate, 1::INTEGER AS delivery_no, read_at+INTERVAL 5 SECOND AS received_at FROM readings WHERE reading_id<=20000
UNION ALL SELECT reading_id, device_id, read_at, heart_rate+1, 2, read_at+INTERVAL 1 HOUR FROM readings WHERE reading_id<=20000 AND hash(reading_id,${seed},'d')%20=0;
CREATE TABLE devices AS SELECT (d+1)::INTEGER AS device_id, ['Cardiology','Pulmonology','Neurology','Geriatrics'][1+(hash(d,${seed},'w')%4)::INTEGER] AS specialty, CASE WHEN d%3=0 THEN 'M200' ELSE 'M300' END AS model FROM range(40) t(d);
CREATE TABLE calibrations AS SELECT (d+1)::INTEGER AS device_id, TIMESTAMP '2026-02-27 06:00:00'+to_hours(CAST(k*170+hash(d,k,${seed})%60 AS BIGINT)) AS calibrated_at, (hash(d,k,${seed},'o')%7)::INTEGER-3 AS offset_bpm FROM range(40) t(d), range(5) u(k);
CREATE TABLE batch_stats AS SELECT batch_id, device_id, COUNT(*) AS n, SUM(heart_rate)::BIGINT AS sum_hr, AVG(heart_rate) AS avg_hr FROM readings WHERE hash(batch_id,device_id,${seed})%4<>0 OR reading_id%5=0 GROUP BY batch_id, device_id;`}

const bankExtra=`INSERT INTO Customers VALUES (7,'Casey',NULL,'High'),(8,'Morgan','NL','Low'),(9,'Casey','NL','Medium'),(10,'Lou','FR','Low');
INSERT INTO Transactions VALUES (109,7,3000,'2026-11-10'),(110,2,900,'2026-11-11'),(111,8,700,'2026-11-12'),(112,9,700,'2026-11-12'),(113,9,1000,'2026-11-02');`;
const datasets={
 bank:{name:'Starter bank',about:'Two small tables for first steps.',build:(seed,engine)=>(engine==='sqlite'?schemaSQL:schemaSQL.replace(/^PRAGMA[^;]*;/,''))+(seed===2?bankExtra:''),
  tables:{Customers:['PK · CustomerID','Name','Country','Risk'],Transactions:['PK · TransactionID','FK · CustomerID','Amount','TxDate']},note:'Customers (1) ⟶ (many) Transactions · CustomerID connects the tables.'},
 banking:{name:'Retail bank',about:'Clients, accounts, payments and KYC reviews.',build:banking,
  tables:{clients:['PK · client_id','full_name','segment','country','onboarded_on','risk_rating (can be NULL)'],accounts:['PK · account_id','FK · client_id','account_type','opened_on','closed_on (NULL = open)'],payments:['PK · payment_id','FK · account_id','booked_at','amount (negative = outgoing)','channel','status','counterparty_country (can be NULL)'],kyc_reviews:['PK · review_id','FK · client_id','due_on','completed_on (NULL = open)','outcome']},
  note:'Segments: Retail, Business, Private. Payment status: Settled, Pending, Reversed. Channels: Card, Online, ATM, Branch. Account types: Current, Savings, Credit.'},
 hospital:{name:'Hospital',about:'Patients, admissions, diagnoses and lab results.',build:hospital,
  tables:{wards:['PK · ward_id','ward_name','specialty','beds'],patients:['PK · patient_id','birth_date','sex','postcode_area (can be NULL)','registered_on'],admissions:['PK · admission_id','FK · patient_id','FK · ward_id','admitted_at','discharged_at (NULL = still admitted)','admission_type'],diagnoses:['PK/FK · admission_id','PK · seq','icd10_code','is_primary (1 or 0)'],lab_results:['PK · result_id','FK · patient_id','test_code','taken_at','value_num (can be NULL)','unit','status']},
  extra:{postgres:{observations:['PK · observation_id','payload (JSONB)']}},
  note:'Admission types: Emergency, Planned, Transfer. Tests: HBA1C, GLUC, CREA, CRP. Result status: Final, Corrected, Cancelled.'},
 telemetry:{name:'Patient monitors',about:'200,000 sensor readings for analytical work.',engines:['duckdb'],build:telemetry,
  tables:{readings:['reading_id','device_id','read_at','heart_rate','spo2 (can be NULL)','batch_id'],deliveries:['reading_id (can repeat)','device_id','read_at','heart_rate','delivery_no','received_at'],devices:['device_id','specialty','model'],calibrations:['device_id','calibrated_at','offset_bpm'],batch_stats:['batch_id','device_id','n','sum_hr','avg_hr']},
  note:'Simulated heart-rate and oxygen readings, one every 13 seconds across 40 devices.'}
};
if(typeof module!=='undefined'&&module.exports)module.exports={datasets,banking,hospital,telemetry};else root.Datasets=datasets;
})(globalThis);
