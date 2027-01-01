/* Data dictionary: what every table and column means. One line per column:
   name | type | key (PK, or FK>table.column) | meaning | possible values ("code = label" where useful).
   tests/content.mjs compares names, types, keys and values with the real data. */
const Dictionary=(()=>{
const column=line=>{const [name,type,key,meaning,values]=line.split('|').map(x=>x.trim());
 const c={name,type,meaning,pk:/PK/.test(key),fk:(key.match(/FK>(\w+)\.(\w+)/)||[]).slice(1)};
 if(values)c.values=values.split(',').map(v=>{const [code,label]=v.split(' = ').map(x=>x.trim());return {code,label}});return c};
const table=(about,...lines)=>({about,columns:lines.map(column)});
const countries='NL = Netherlands, BE = Belgium, DE = Germany, FR = France';
const docs={
bank:{
 Customers:table('One row per customer.','CustomerID|INTEGER|PK|Customer number','Name|TEXT||First name. Two customers can share one','Country|TEXT||Country of residence. NULL = unknown|'+countries,'Risk|TEXT||Risk class|Low, Medium, High'),
 Transactions:table('One row per transaction of a customer.','TransactionID|INTEGER|PK|Transaction number','CustomerID|INTEGER|FK>Customers.CustomerID|The customer it belongs to','Amount|DECIMAL(12,2)||Amount in euros. Negative = money going out','TxDate|DATE||Day of the transaction, as YYYY-MM-DD')},
banking:{
 clients:table('One row per client of the bank.','client_id|INTEGER|PK|Client number','full_name|TEXT||First and last name. Names can repeat','segment|TEXT||Type of client|Retail, Business, Private','country|TEXT||Country of residence, as a two-letter code|'+countries,'onboarded_on|DATE||Day the person became a client','risk_rating|TEXT||Current risk class. NULL = not rated yet|Low, Medium, High'),
 accounts:table('One row per account. A client can have several, or none.','account_id|INTEGER|PK|Account number','client_id|INTEGER|FK>clients.client_id|The client who holds the account','account_type|TEXT||Kind of account|Current, Savings, Credit','opened_on|DATE||Day the account was opened','closed_on|DATE||Day the account was closed. NULL = still open'),
 payments:table('One row per payment on an account, in or out.','payment_id|INTEGER|PK|Payment number','account_id|INTEGER|FK>accounts.account_id|The account it was booked on','booked_at|TIMESTAMP||Date and time of booking','amount|DECIMAL(12,2)||Amount in euros. Positive = incoming, negative = outgoing','channel|TEXT||How the payment was made|Card, Online, ATM, Branch','status|TEXT||Settled = completed, Pending = not completed yet, Reversed = undone|Settled, Pending, Reversed','counterparty_country|TEXT||Country of the other party. NULL = unknown|NL = Netherlands, BE = Belgium, DE = Germany, US = United States, GB = United Kingdom'),
 kyc_reviews:table('One row per periodic identity check (know your customer) of a client.','review_id|INTEGER|PK|Review number','client_id|INTEGER|FK>clients.client_id|The client being checked','due_on|DATE||Day the review should be finished','completed_on|DATE||Day it was finished. NULL = still open','outcome|TEXT||Result of the review. NULL while it is open. Escalated = passed on for further investigation, Exit = the bank ends the relationship|Approved, Escalated, Exit')},
hospital:{
 wards:table('One row per ward.','ward_id|INTEGER|PK|Ward number','ward_name|TEXT||Short location code of the ward, not its medical field|A1, A2, B1, B2, C1, C2, D1','specialty|TEXT||Medical field of the ward|Cardiology, Pulmonology, Internal medicine, Surgery, Neurology, Geriatrics, Day care','beds|INTEGER||Number of beds'),
 patients:table('One row per registered patient.','patient_id|INTEGER|PK|Patient number','birth_date|DATE||Date of birth','sex|TEXT||Registered sex|F = female, M = male','postcode_area|TEXT||First two digits of the postcode. NULL = unknown','registered_on|DATE||Day the patient was registered'),
 admissions:table('One row per hospital stay. A patient can be admitted several times.','admission_id|INTEGER|PK|Admission number','patient_id|INTEGER|FK>patients.patient_id|The admitted patient','ward_id|INTEGER|FK>wards.ward_id|The ward of the stay','admitted_at|TIMESTAMP||Date and time of arrival','discharged_at|TIMESTAMP||Date and time of leaving. NULL = still admitted','admission_type|TEXT||How the patient came in. Transfer = from another hospital|Emergency, Planned, Transfer'),
 diagnoses:table('One row per diagnosis of an admission. Each admission has one to three.','admission_id|INTEGER|PK FK>admissions.admission_id|The admission','seq|INTEGER|PK|Number of the diagnosis within the admission','icd10_code|TEXT||International diagnosis code. I21.4 and I50.0 concern the heart, I63.9 is a stroke|I21.4 = heart attack, I50.0 = heart failure, J18.9 = pneumonia, J44.1 = COPD, E11.9 = type 2 diabetes, N17.9 = kidney failure, S72.0 = hip fracture, I63.9 = stroke, K35.8 = appendicitis, A41.9 = sepsis','is_primary|INTEGER||1 = the main diagnosis, 0 = an additional one'),
 lab_results:table('One row per laboratory result.','result_id|INTEGER|PK|Result number','patient_id|INTEGER|FK>patients.patient_id|The tested patient','test_code|TEXT||Which test was done|HBA1C = long-term blood sugar, GLUC = glucose, CREA = creatinine (kidneys), CRP = inflammation','taken_at|TIMESTAMP||Date and time of the sample','value_num|DECIMAL(8,1)||Measured value, in the unit of that row. NULL = no value recorded','unit|TEXT||Unit of the value. Glucose appears in two units|mmol/mol, mmol/L, mg/dL, umol/L, mg/L','status|TEXT||Final = valid, Corrected = replaced by a correction, Cancelled = not valid|Final, Corrected, Cancelled'),
 observations:table('One row per bedside observation, stored as JSON.','observation_id|INTEGER|PK|Observation number','payload|JSONB||Fields: patient (patient number), taken (date), code (blood-pressure or temperature) and components, a list of {name, value}. Blood pressure has systolic and diastolic; temperature has celsius')},
telemetry:{
 readings:table('One row per monitor reading: 200,000 rows, one every 13 seconds.','reading_id|INTEGER||Reading number, unique','device_id|INTEGER|FK>devices.device_id|The monitor','read_at|TIMESTAMP||Date and time of the reading','heart_rate|INTEGER||Heart beats per minute','spo2|INTEGER||Oxygen saturation in percent. NULL = no measurement','batch_id|INTEGER||Loading batch, 1 to 8'),
 deliveries:table('One row per delivered message. A reading can be delivered twice.','reading_id|INTEGER|FK>readings.reading_id|The reading. It can repeat here','device_id|INTEGER|FK>devices.device_id|The monitor','read_at|TIMESTAMP||Date and time of the reading','heart_rate|INTEGER||Heart rate as delivered','delivery_no|INTEGER||1 = first delivery, 2 = second','received_at|TIMESTAMP||Date and time the message arrived'),
 devices:table('One row per monitor.','device_id|INTEGER||Monitor number, unique','specialty|VARCHAR||Medical field where it is used|Cardiology, Pulmonology, Neurology, Geriatrics','model|VARCHAR||Model of the monitor|M200, M300'),
 calibrations:table('One row per calibration of a monitor.','device_id|INTEGER|FK>devices.device_id|The monitor','calibrated_at|TIMESTAMP||Date and time of the calibration','offset_bpm|INTEGER||Correction to add to heart_rate from then on'),
 batch_stats:table('One summary row per batch and device.','batch_id|INTEGER||Loading batch','device_id|INTEGER|FK>devices.device_id|The monitor','n|BIGINT||Number of readings summarised','sum_hr|BIGINT||Sum of their heart rates','avg_hr|DOUBLE||Average heart rate of this batch and device')}
};
/* Extra tables that some workshops start with. */
const labs={
 StagedPayments:table('Imported payments, before cleaning.','PaymentRef|TEXT||Reference of the payment','AmountText|TEXT||The amount, still stored as text'),
 ImportedCustomers:table('Imported customer records, possibly with repeats.','Email|TEXT||Email address','Name|TEXT||Name as imported'),
 Balances:table('One row per account.','AccountID|INTEGER|PK|Account number','Balance|INTEGER||Balance in euros'),
 Accounts:table('One row per account.','AccountID|INTEGER|PK|Account number'),
 ImportedReviews:table('Imported reviews, with the branch repeated on each row.','ReviewID|INTEGER||Review number','BranchCode|TEXT||Short code of the branch','BranchName|TEXT||Name of the branch'),
 Branches:table('One row per branch.','BranchCode|TEXT|PK|Short code of the branch','BranchName|TEXT||Name of the branch'),
 LegacyReviews:table('Reviews from an older system.','ReviewID|INTEGER|PK|Review number','OfficeCode|TEXT||Short code of the branch','OfficeName|TEXT||Name of the branch, also stored in Branches'),
 CountryDimension:table('One row per country.','CountryCode|TEXT|PK|Two-letter code, as in Customers.Country','CountryName|TEXT||Full name'),
 VerifiedAddresses:table('The country of each customer according to a verified source.','CustomerID|INTEGER|PK|Customer number, as in Customers','Country|TEXT||Verified country|'+countries)
};
/* Everyday words in the questions that stand for something specific in the data. */
const terms={
 bank:[[/\bunknown (c|C)ountry|(c|C)ountry is unknown/,'Customers.Country is NULL when the country is unknown.']],
 banking:[[/\b(incoming|outgoing)\b/i,'payments.amount is positive for incoming and negative for outgoing money.'],[/\b(open|closed)\b[^.]{0,40}\baccounts?\b|\baccounts?\b[^.]{0,60}\b(open|closed|closing)\b/i,'An account is open while accounts.closed_on is NULL.'],[/\b(open|completed|finished)\b[^.]{0,30}\breviews?\b|\breviews?\b[^.]{0,60}\b(open|completed|finished)\b/i,'A review is open while kyc_reviews.completed_on is NULL.'],[/risk rating|\brat(ed|ing)\b/i,'clients.risk_rating is NULL when there is no rating.'],[/counterparty country/i,'payments.counterparty_country is NULL when it is unknown.']],
 hospital:[[/\bcompleted (admission|stay)|\b(open|still) admi|discharge/i,'A stay is completed once admissions.discharged_at is filled. NULL means still admitted.'],[/primary diagnosis/i,'diagnoses.is_primary is 1 for the primary diagnosis.'],[/postcode/i,'patients.postcode_area is NULL when it is unknown.'],[/\b(with|without|have|has|had|missing)\b[^.]{0,20}\bvalues?\b/i,'lab_results.value_num is NULL when no value was recorded.']],
 telemetry:[[/spo2|oxygen/i,'readings.spo2 is the oxygen saturation, and NULL when it was not measured.']]
};
function tables(dataset,engine='sqlite',setup=''){
 const d=docs[dataset],out={};
 for(const t of Object.keys(d))if(t!=='observations'||engine==='postgres')out[t]=d[t];
 for(const m of (setup||'').matchAll(/CREATE TABLE (\w+)/gi))if(labs[m[1]])out[m[1]]=labs[m[1]];
 return out;
}
/* Where each known value lives: Neurology -> wards.specialty. */
function homes(ts){const map=new Map();for(const [t,d] of Object.entries(ts))for(const c of d.columns)for(const v of c.values||[])map.set(v.code,[...(map.get(v.code)||[]),t+'.'+c.name]);return map}
/* Explains data conventions behind words in a question. It only looks at the question, never at the answer. */
function notes(text,dataset,engine,setup){
 const ts=tables(dataset,engine,setup),found=new Map();
 for(const [value,where] of homes(ts))if(value.length>1&&new RegExp('(?<![\\w])'+value.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&')+'(?![\\w])').test(text))for(const w of [where.join(' and ')])found.set(w,[...(found.get(w)||[]),value]);
 const list=[...found].map(([w,vs])=>vs.map(v=>'“'+v+'”').join(', ')+(vs.length>1?' are values of ':' is a value of ')+w+'.');
 for(const [re,note] of terms[dataset]||[])if(re.test(text))list.push(note);
 return list;
}
/* A query that returns nothing often compares with a value that is not in the data. */
function zeroRowHints(sql,dataset,engine,setup){
 const ts=tables(dataset,engine,setup),where=homes(ts),out=[];
 for(const m of sql.replace(/--[^\n]*/g,' ').matchAll(/(?:\w+\.)?(\w+)\s*(?:=|LIKE|IN\s*\()\s*((?:'[^']*'\s*,?\s*)+)/gi)){
  const cols=Object.entries(ts).flatMap(([t,d])=>d.columns.filter(c=>c.name.toLowerCase()===m[1].toLowerCase()&&c.values).map(c=>({t,c})));if(!cols.length)continue;
  for(const [,lit] of m[2].matchAll(/'([^']*)'/g)){
   if(/[%_]/.test(lit)||cols.some(({c})=>c.values.some(v=>v.code===lit)))continue;
   const near=cols.flatMap(({c})=>c.values).find(v=>v.code.toLowerCase()===lit.trim().toLowerCase()),other=[...where].find(([v])=>v.toLowerCase()===lit.trim().toLowerCase());
   out.push('“'+lit+'” does not occur in '+m[1]+'. '+(near?'It is stored as “'+near.code+'”.':other?'It is a value of '+other[1].join(' and ')+'.':cols[0].t+'.'+cols[0].c.name+' contains: '+cols[0].c.values.map(v=>v.code).join(', ')+'.'));
  }
 }
 return [...new Set(out)];
}
for(const [k,d] of Object.entries(docs)){const text=c=>(c.pk&&c.fk.length?'PK/FK · ':c.pk?'PK · ':c.fk.length?'FK · ':'')+c.name,all=Object.fromEntries(Object.entries(d).map(([t,x])=>[t,x.columns.map(text)]));
 const {observations,...rest}=all;Datasets[k].tables=rest;if(observations)Datasets[k].extra={postgres:{observations}}}
return {tables,notes,zeroRowHints,labs};
})();
