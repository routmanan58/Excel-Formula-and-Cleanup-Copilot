import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

// ===== TYPES =====
type ColumnInfo = {
  name: string;
  type: string;
  nonNull: number;
  nullCount: number;
  unique: number;
  sampleValues: string[];
};

type StatsInfo = {
  totalRows: number;
  totalCols: number;
  totalCells: number;
  missingCells: number;
  duplicateRows: number;
  columns: ColumnInfo[];
};

interface CopilotResult {
  response: string;
  operation?: string;
  operationLabel?: string;
  options?: Record<string, unknown>;
  generatedExcel?: { data: Record<string, unknown>[]; headers: string[]; sheetName: string };
}

// ===== AI INSTANCE (reused) =====
let zaiInstance: ReturnType<typeof ZAI.create> extends Promise<infer T> ? T : never;
let zaiReady = false;

async function getZAI() {
  if (!zaiReady) {
    zaiInstance = await ZAI.create();
    zaiReady = true;
  }
  return zaiInstance;
}

// ===== DATA ANALYSIS HELPERS =====
function getNumericValues(colName: string, data: Record<string, unknown>[]): number[] {
  return data.map(r => Number(r[colName])).filter(n => !isNaN(n));
}
function getTextValues(colName: string, data: Record<string, unknown>[]): string[] {
  return data.map(r => String(r[colName] ?? '')).filter(v => v !== '' && v !== 'undefined' && v !== 'null');
}
function mean(vals: number[]): number {
  return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}
function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const sorted = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function stddev(vals: number[]): number {
  if (vals.length < 2) return 0;
  const m = mean(vals);
  return Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / (vals.length - 1));
}
function percentile(vals: number[], p: number): number {
  const sorted = [...vals].sort((a, b) => a - b);
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (idx - lo) * (sorted[hi] - sorted[lo]);
}
function mode(vals: string[]): { value: string; count: number }[] {
  const freq = new Map<string, number>();
  for (const v of vals) freq.set(v, (freq.get(v) || 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([value, count]) => ({ value, count }));
}
function corrCol(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  const ma = mean(a.slice(0, n)); const mb = mean(b.slice(0, n));
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { const diffA = a[i] - ma; const diffB = b[i] - mb; num += diffA * diffB; da += diffA * diffA; db += diffB * diffB; }
  const denom = Math.sqrt(da * db);
  return denom === 0 ? 0 : num / denom;
}
function formatNum(n: number, decimals = 2): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// ===== BUILD DATA CONTEXT FOR AI =====
function buildDataContext(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const maxRows = Math.min(data.length, 50);
  const sampleRows = data.slice(0, maxRows);

  // Build column summaries with real stats
  let colSummary = '';
  for (const col of stats.columns) {
    let extra = '';
    if (col.type === 'number' && data.length > 0) {
      const nums = getNumericValues(col.name, data);
      if (nums.length > 0) {
        extra = ` | Min=${formatNum(Math.min(...nums))} Max=${formatNum(Math.max(...nums))} Mean=${formatNum(mean(nums))} Median=${formatNum(median(nums))} StdDev=${formatNum(stddev(nums))}`;
      }
    } else if (col.type === 'string' && data.length > 0) {
      const vals = getTextValues(col.name, data);
      if (vals.length > 0) {
        const top3 = mode(vals).slice(0, 3);
        extra = ` | Top values: ${top3.map(t => `"${t.value}"(${t.count})`).join(', ')}`;
      }
    }
    colSummary += `  - ${col.name}: type=${col.type}, filled=${col.nonNull}/${stats.totalRows}, nulls=${col.nullCount}, unique=${col.unique}${extra}\n`;
  }

  return `## Dataset Overview
- Rows: ${stats.totalRows} | Columns: ${stats.totalCols} | Missing cells: ${stats.missingCells} | Duplicate rows: ${stats.duplicateRows}

## Column Statistics
${colSummary}
## Sample Data (first ${maxRows} rows)
${headers.join('\t')}\n${sampleRows.map(row => headers.map(h => {
    const v = String(row[h] ?? '');
    return v.length > 40 ? v.substring(0, 37) + '...' : v;
  }).join('\t')).join('\n')}`;
}

// ===== EXCEL GENERATION (kept from before — works well for structured data) =====
function detectCreateIntent(msg: string): { type: string; params: Record<string, string> } | null {
  const lower = msg.toLowerCase();
  const createPatterns = [
    /(?:create|generate|make|build|produce|design)\s+(?:a\s+|an\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook|file)/i,
    /(?:create|generate|make|build|produce)\s+(?:me\s+)?(?:a\s+)?(?:new\s+)?(?:excel\s+)?(?:file|sheet|table)/i,
    /(?:i\s+(?:want|need)\s+(?:a|an)\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook)\s+(?:with|that\s+has|containing|for)/i,
    /(?:give\s+me|show\s+me|build\s+me)\s+(?:a\s+)?(?:an?\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook)/i,
  ];
  for (const pattern of createPatterns) {
    if (pattern.test(lower)) return { type: 'generic', params: { rawPrompt: msg } };
  }
  return null;
}

function generateExcelFromPrompt(prompt: string): { data: Record<string, unknown>[]; headers: string[]; sheetName: string } | null {
  const lower = prompt.toLowerCase();
  if (/employee|staff|worker|team|personnel|payroll/i.test(lower)) return generateEmployeeData(prompt);
  if (/sale|revenue|income|profit|transaction|order|invoice/i.test(lower)) return generateSalesData(prompt);
  if (/inventory|stock|product|catalog|warehouse|sku/i.test(lower)) return generateInventoryData(prompt);
  if (/budget|expense|cost|spending|financial|finance|account/i.test(lower)) return generateBudgetData(prompt);
  if (/schedule|calendar|timeline|project plan|gantt|deadline|milestone/i.test(lower)) return generateScheduleData(prompt);
  if (/student|grade|school|university|course|exam|mark|score|education/i.test(lower)) return generateStudentData(prompt);
  if (/contact|customer|client|crm|lead|prospect|address|phone|email.*list/i.test(lower)) return generateContactData(prompt);
  if (/survey|feedback|review|rating|questionnaire|poll|response/i.test(lower)) return generateSurveyData(prompt);
  if (/fitness|health|workout|exercise|weight|calorie|step|heart|blood/i.test(lower)) return generateFitnessData(prompt);
  if (/recipe|meal|food|nutrition|diet|menu|grocery|ingredient/i.test(lower)) return generateRecipeData(prompt);
  return generateGenericData(prompt);
}

function parseRowCount(prompt: string, defaultCount = 20): number {
  const match = prompt.match(/(\d+)\s*(rows?|entries?|records?|items?|lines?|people?|students?|employees?)/i);
  if (match) { const count = parseInt(match[1], 10); return Math.min(Math.max(count, 1), 500); }
  return defaultCount;
}

const FIRST_NAMES = ['James','Mary','Robert','Patricia','John','Jennifer','Michael','Linda','David','Elizabeth','William','Barbara','Richard','Susan','Joseph','Jessica','Thomas','Sarah','Christopher','Karen','Charles','Lisa','Daniel','Nancy','Matthew','Betty','Anthony','Margaret','Mark','Sandra','Donald','Ashley','Steven','Kimberly','Andrew','Emily','Paul','Donna','Joshua','Michelle','Kenneth','Carol','Kevin','Amanda','Brian','Dorothy','George','Melissa','Timothy','Deborah'];
const LAST_NAMES = ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Rodriguez','Martinez','Hernandez','Lopez','Gonzalez','Wilson','Anderson','Thomas','Taylor','Moore','Jackson','Martin','Lee','Perez','Thompson','White','Harris','Sanchez','Clark','Ramirez','Lewis','Robinson','Walker','Young','Allen','King','Wright','Scott','Torres','Hill','Flores','Green','Adams','Nelson','Baker','Hall','Rivera','Campbell','Mitchell','Carter','Roberts'];
const COMPANIES = ['Acme Corp','TechStart Inc','Global Solutions','DataFlow Systems','CloudNine Tech','Pinnacle Labs','NovaTech','Synergy Corp','Quantum Dynamics','Apex Industries','Stellar Systems','Meridian Group','Vanguard Tech','Zenith Corp','Catalyst Solutions','FusionWorks','Prism Analytics','Orbit Systems','Nexus Digital','Beacon AI','Pulse Technologies','Crestview Corp','Ironclad Systems','Silverline Tech','Emerald Software'];
const DEPARTMENTS = ['Engineering','Sales','Marketing','Finance','HR','Operations','Product','Design','Legal','Support','Analytics','R&D','QA','Customer Success','Strategy'];
const CITIES = ['New York','San Francisco','Chicago','Austin','Seattle','Boston','Denver','Los Angeles','Miami','Portland','Atlanta','Dallas','Minneapolis','Phoenix','Nashville','Charlotte','San Diego','DC','Philadelphia','Detroit'];
const COUNTRIES = ['United States','United Kingdom','Canada','Germany','Australia','India','Brazil','Japan','France','Netherlands','Singapore','South Korea','Sweden','Switzerland','Ireland'];
const STATUSES = ['Active','Inactive','Pending','Completed','In Progress','On Hold','Cancelled','Approved','Review','Draft'];
const CATEGORIES = ['Electronics','Clothing','Food & Beverage','Office Supplies','Software','Furniture','Healthcare','Education','Automotive','Entertainment','Travel','Consulting','Manufacturing','Logistics','Telecommunications'];
const PRODUCTS = ['Laptop Pro X1','Wireless Mouse','USB-C Hub','Mechanical Keyboard','27" Monitor','Webcam HD','Noise-Cancelling Headphones','Standing Desk','Ergonomic Chair','External SSD 1TB','Wireless Charger','Bluetooth Speaker','Smartphone Case','Screen Protector','Power Bank','Tablet Stand','USB Microphone','LED Desk Lamp','Cable Management Kit','Monitor Arm'];

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function pickN<T>(arr: T[], n: number): T[] { const shuffled = [...arr].sort(() => Math.random() - 0.5); return shuffled.slice(0, Math.min(n, arr.length)); }
function randInt(min: number, max: number): number { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randFloat(min: number, max: number, dec = 2): number { return parseFloat((Math.random() * (max - min) + min).toFixed(dec)); }
function randDate(start: string, end: string): string { const s = new Date(start).getTime(); const e = new Date(end).getTime(); const d = new Date(s + Math.random() * (e - s)); return d.toISOString().split('T')[0]; }
function genEmail(first: string, last: string): string { const domains = ['gmail.com','outlook.com','company.com','acme.co','tech.io','corp.net']; return `${first.toLowerCase()}.${last.toLowerCase()}@${pick(domains)}`; }
function genPhone(): string { return `(${randInt(200,999)}) ${randInt(200,999)}-${randInt(1000,9999)}`; }

function generateEmployeeData(prompt: string) {
  const count = parseRowCount(prompt, 25);
  const headers = ['Employee ID','First Name','Last Name','Email','Department','Title','Salary','Hire Date','City','Status'];
  const titles: Record<string, string[]> = {
    Engineering: ['Software Engineer','Senior Engineer','Tech Lead','Principal Engineer','DevOps Engineer','Frontend Developer','Backend Developer','QA Engineer'],
    Sales: ['Sales Representative','Account Executive','Sales Manager','Business Development Rep','Sales Engineer'],
    Marketing: ['Marketing Specialist','Content Manager','SEO Analyst','Growth Manager','Brand Strategist'],
    Finance: ['Financial Analyst','Accountant','Controller','Tax Specialist','FP&A Manager'],
    HR: ['HR Specialist','Recruiter','HR Manager','People Operations','Compensation Analyst'],
    Operations: ['Operations Manager','Supply Chain Analyst','Project Manager','Process Engineer'],
    Product: ['Product Manager','Product Analyst','Product Designer','Scrum Master'],
    Design: ['UI Designer','UX Researcher','Visual Designer','Design Lead'],
    Support: ['Support Engineer','Support Manager','Technical Writer','Customer Success Manager'],
    Analytics: ['Data Analyst','Data Scientist','Analytics Engineer','BI Developer'],
  };
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST_NAMES); const last = pick(LAST_NAMES); const dept = pick(DEPARTMENTS);
    const deptTitles = titles[dept] || ['Associate','Specialist','Coordinator'];
    const salaryBase = dept === 'Engineering' ? randInt(85, 185) : dept === 'Sales' ? randInt(55, 140) : dept === 'Finance' ? randInt(60, 150) : randInt(45, 120);
    data.push({ 'Employee ID': `EMP-${String(i + 1001).padStart(4, '0')}`, 'First Name': first, 'Last Name': last, 'Email': genEmail(first, last), 'Department': dept, 'Title': pick(deptTitles), 'Salary': salaryBase * 1000, 'Hire Date': randDate('2015-01-01', '2025-06-15'), 'City': pick(CITIES), 'Status': pick(['Active', 'Active', 'Active', 'On Leave', 'Probation']) });
  }
  return { data, headers, sheetName: 'Employees' };
}

function generateSalesData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Order ID','Date','Customer','Product','Category','Quantity','Unit Price','Total','Discount','Final Amount','Payment Method','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const qty = randInt(1, 50); const unitPrice = randFloat(9.99, 499.99); const total = qty * unitPrice;
    const discount = Math.random() > 0.6 ? randFloat(5, 20) : 0; const finalAmt = total * (1 - discount / 100);
    data.push({ 'Order ID': `ORD-${String(i + 20001).padStart(5, '0')}`, 'Date': randDate('2024-01-01', '2025-08-20'), 'Customer': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`, 'Product': pick(PRODUCTS), 'Category': pick(CATEGORIES), 'Quantity': qty, 'Unit Price': unitPrice, 'Total': parseFloat(total.toFixed(2)), 'Discount': discount > 0 ? `${discount}%` : '0%', 'Final Amount': parseFloat(finalAmt.toFixed(2)), 'Payment Method': pick(['Credit Card','PayPal','Bank Transfer','Cash','Invoice']), 'Status': pick(['Completed','Completed','Completed','Pending','Shipped','Processing','Cancelled']) });
  }
  return { data, headers, sheetName: 'Sales' };
}

function generateInventoryData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['SKU','Product Name','Category','Unit Price','Cost','Quantity In Stock','Reorder Level','Supplier','Warehouse','Last Restocked','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const qty = randInt(0, 500); const reorderLevel = randInt(10, 50);
    data.push({ 'SKU': `SKU-${String(i + 10001).padStart(5, '0')}`, 'Product Name': pick(PRODUCTS), 'Category': pick(CATEGORIES), 'Unit Price': randFloat(9.99, 299.99), 'Cost': randFloat(5.00, 150.00), 'Quantity In Stock': qty, 'Reorder Level': reorderLevel, 'Supplier': pick(COMPANIES), 'Warehouse': pick(['Warehouse A','Warehouse B','Warehouse C','Main Distribution','East Coast Hub','West Coast Hub']), 'Last Restocked': randDate('2025-01-01', '2025-08-15'), 'Status': qty <= reorderLevel ? 'Low Stock' : qty === 0 ? 'Out of Stock' : 'In Stock' });
  }
  return { data, headers, sheetName: 'Inventory' };
}

function generateBudgetData(prompt: string) {
  const count = parseRowCount(prompt, 24);
  const headers = ['Month','Department','Budget Allocated','Actual Spend','Variance','Variance %','Category','Notes','Approval Status'];
  const months = ['Jan 2025','Feb 2025','Mar 2025','Apr 2025','May 2025','Jun 2025','Jul 2025','Aug 2025','Sep 2025','Oct 2025','Nov 2025','Dec 2025'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const allocated = randInt(10000, 200000); const variancePct = randFloat(-15, 25); const actual = allocated * (1 + variancePct / 100);
    data.push({ 'Month': pick(months), 'Department': pick(DEPARTMENTS.slice(0, 10)), 'Budget Allocated': allocated, 'Actual Spend': parseFloat(actual.toFixed(2)), 'Variance': parseFloat((allocated - actual).toFixed(2)), 'Variance %': `${variancePct > 0 ? '+' : ''}${variancePct.toFixed(1)}%`, 'Category': pick(['Operations','Marketing','Technology','Travel','Training','Equipment','Software','Subscriptions','Contractors','Events']), 'Notes': pick(['','','Q4 planning','Annual review','Rebudgeted','One-time expense','Recurring','Seasonal adjustment']), 'Approval Status': pick(['Approved','Approved','Approved','Pending Review','Under Review','Finalized']) });
  }
  return { data, headers, sheetName: 'Budget' };
}

function generateScheduleData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['Task ID','Task Name','Assignee','Start Date','End Date','Duration (Days)','Priority','Status','Dependencies','Completion %'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const start = randDate('2025-07-01', '2025-10-01'); const dur = randInt(2, 30); const startD = new Date(start); const endD = new Date(startD.getTime() + dur * 86400000);
    data.push({ 'Task ID': `TSK-${String(i + 1).padStart(3, '0')}`, 'Task Name': pick(['Design UI mockups','API development','Database migration','User testing','Documentation','Code review','Deployment','Sprint planning','Client meeting','Performance testing','Security audit','Data backup','Feature rollout','Bug fixes','Release notes','Stakeholder presentation','Training session','Onboarding setup','Integration testing','Load testing']), 'Assignee': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`, 'Start Date': start, 'End Date': endD.toISOString().split('T')[0], 'Duration (Days)': dur, 'Priority': pick(['High','Medium','Medium','Low','Critical','High']), 'Status': pick(['Not Started','In Progress','In Progress','Completed','Blocked','On Hold']), 'Dependencies': i > 0 ? `TSK-${String(randInt(1, Math.max(1, i))).padStart(3, '0')}` : 'None', 'Completion %': `${pick([0,0,10,25,50,75,90,100])}%` });
  }
  return { data, headers, sheetName: 'Project Schedule' };
}

function generateStudentData(prompt: string) {
  const count = parseRowCount(prompt, 25);
  const headers = ['Student ID','Name','Grade','Math','Science','English','History','Art','Average','Total','Grade Letter','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const math = randInt(40, 100); const science = randInt(35, 100); const english = randInt(45, 100); const history = randInt(40, 98); const art = randInt(50, 100); const avg = (math + science + english + history + art) / 5; const gradeLetter = avg >= 90 ? 'A' : avg >= 80 ? 'B' : avg >= 70 ? 'C' : avg >= 60 ? 'D' : 'F';
    data.push({ 'Student ID': `STU-${String(i + 1001).padStart(4, '0')}`, 'Name': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`, 'Grade': pick(['9th','10th','11th','12th']), 'Math': math, 'Science': science, 'English': english, 'History': history, 'Art': art, 'Average': parseFloat(avg.toFixed(1)), 'Total': math + science + english + history + art, 'Grade Letter': gradeLetter, 'Status': gradeLetter === 'F' ? 'Failing' : avg < 70 ? 'At Risk' : 'Passing' });
  }
  return { data, headers, sheetName: 'Student Grades' };
}

function generateContactData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Contact ID','Name','Email','Phone','Company','Title','City','Country','Lead Source','Last Contact','Deal Value','Stage'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST_NAMES); const last = pick(LAST_NAMES);
    data.push({ 'Contact ID': `CON-${String(i + 5001).padStart(4, '0')}`, 'Name': `${first} ${last}`, 'Email': genEmail(first, last), 'Phone': genPhone(), 'Company': pick(COMPANIES), 'Title': pick(['CEO','CTO','VP Sales','Director','Manager','Analyst','Consultant','Founder','COO','CFO']), 'City': pick(CITIES), 'Country': pick(COUNTRIES), 'Lead Source': pick(['Website','Referral','LinkedIn','Conference','Cold Outreach','Webinar','Partner','Advertisement']), 'Last Contact': randDate('2025-01-01', '2025-08-20'), 'Deal Value': Math.random() > 0.3 ? randInt(5000, 500000) : 0, 'Stage': pick(['Prospect','Qualified','Proposal','Negotiation','Closed Won','Closed Lost','Nurturing']) });
  }
  return { data, headers, sheetName: 'Contacts' };
}

function generateSurveyData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Response ID','Date','Overall Satisfaction','Ease of Use','Customer Support','Value for Money','NPS Score','Would Recommend','Feature Most Liked','Biggest Pain Point','Comments'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    data.push({ 'Response ID': `SUR-${String(i + 3001).padStart(4, '0')}`, 'Date': randDate('2025-01-01', '2025-08-15'), 'Overall Satisfaction': pick(['Very Satisfied','Satisfied','Neutral','Dissatisfied','Very Dissatisfied']), 'Ease of Use': randInt(1, 5), 'Customer Support': randInt(1, 5), 'Value for Money': randInt(1, 5), 'NPS Score': randInt(0, 10), 'Would Recommend': pick(['Yes','Yes','Yes','Maybe','No']), 'Feature Most Liked': pick(['Dashboard','Reports','API Integration','Mobile App','Automation','Collaboration','Custom Fields','Analytics']), 'Biggest Pain Point': pick(['Slow loading','Missing features','Complex setup','Pricing','Limited integrations','Learning curve','No offline mode','Data export issues']), 'Comments': Math.random() > 0.4 ? pick(['Great product!','Could use improvement','Love the new update','Needs better documentation','Excellent support team','Too expensive for small teams','Would like more templates','Integration with Slack would be nice','The UI is intuitive','Response time is good'],'') : '' });
  }
  return { data, headers, sheetName: 'Survey Results' };
}

function generateFitnessData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Date','Exercise','Duration (min)','Calories Burned','Steps','Distance (km)','Heart Rate Avg','Heart Rate Max','Sleep Hours','Water Intake (L)','Weight (kg)','Notes'];
  const data: Record<string, unknown>[] = [];
  let baseWeight = randFloat(60, 95);
  for (let i = 0; i < count; i++) {
    const exercise = pick(['Running','Cycling','Swimming','Weight Training','Yoga','HIIT','Walking','Rowing','Jump Rope','Pilates']);
    const duration = randInt(20, 90); const calories = duration * randInt(5, 15);
    const isCardio = ['Running','Cycling','Swimming','HIIT','Walking','Rowing','Jump Rope'].includes(exercise);
    baseWeight += randFloat(-0.3, 0.2);
    data.push({ 'Date': randDate('2025-06-01', '2025-08-20'), 'Exercise': exercise, 'Duration (min)': duration, 'Calories Burned': calories, 'Steps': isCardio ? randInt(3000, 15000) : randInt(1000, 5000), 'Distance (km)': isCardio ? parseFloat((duration * randFloat(0.05, 0.2)).toFixed(1)) : 0, 'Heart Rate Avg': randInt(90, 165), 'Heart Rate Max': randInt(140, 195), 'Sleep Hours': parseFloat(randFloat(5.5, 9.0).toFixed(1)), 'Water Intake (L)': parseFloat(randFloat(1.5, 4.0).toFixed(1)), 'Weight (kg)': parseFloat(baseWeight.toFixed(1)), 'Notes': pick(['','Felt great','Tired','New personal best','Easy session','Need more rest','Morning session','With training partner','','Post-workout meal skipped']) });
  }
  return { data, headers, sheetName: 'Fitness Tracker' };
}

function generateRecipeData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['Recipe ID','Recipe Name','Category','Cuisine','Prep Time (min)','Cook Time (min)','Servings','Calories Per Serving','Protein (g)','Carbs (g)','Fat (g)','Ingredients','Difficulty','Rating'];
  const recipes = [{ name: 'Grilled Chicken Salad', cuisine: 'American' },{ name: 'Spaghetti Bolognese', cuisine: 'Italian' },{ name: 'Chicken Tikka Masala', cuisine: 'Indian' },{ name: 'Sushi Roll Platter', cuisine: 'Japanese' },{ name: 'Beef Tacos', cuisine: 'Mexican' },{ name: 'Pad Thai', cuisine: 'Thai' },{ name: 'Caesar Salad', cuisine: 'French' },{ name: 'Falafel Wrap', cuisine: 'Mediterranean' },{ name: 'Beef Stew', cuisine: 'Irish' },{ name: 'Stir Fry Noodles', cuisine: 'Chinese' },{ name: 'Fish and Chips', cuisine: 'British' },{ name: 'Mushroom Risotto', cuisine: 'Italian' },{ name: 'Greek Salad', cuisine: 'Greek' },{ name: 'Tom Yum Soup', cuisine: 'Thai' },{ name: 'Kimchi Fried Rice', cuisine: 'Korean' }];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const recipe = recipes[i % recipes.length];
    data.push({ 'Recipe ID': `RCP-${String(i + 1).padStart(3, '0')}`, 'Recipe Name': i < recipes.length ? recipe.name : `${pick(['Grilled','Baked','Roasted','Pan-seared'])} ${pick(['Salmon','Lamb','Tofu','Shrimp','Pork'])} with ${pick(['Herbs','Vegetables','Rice','Pasta','Quinoa'])}`, 'Category': pick(['Main Course','Appetizer','Soup','Salad','Dessert','Side Dish','Breakfast']), 'Cuisine': recipe.cuisine, 'Prep Time (min)': randInt(5, 45), 'Cook Time (min)': randInt(10, 90), 'Servings': randInt(1, 8), 'Calories Per Serving': randInt(150, 800), 'Protein (g)': randInt(5, 60), 'Carbs (g)': randInt(10, 80), 'Fat (g)': randInt(3, 45), 'Ingredients': pickN(['Chicken breast','Olive oil','Garlic','Onion','Tomatoes','Rice','Bell peppers','Cheese','Lemon','Basil','Ginger','Soy sauce','Coconut milk','Chickpeas','Spinach'], randInt(4, 8)).join(', '), 'Difficulty': pick(['Easy','Easy','Medium','Medium','Hard']), 'Rating': parseFloat(randFloat(3.0, 5.0).toFixed(1)) });
  }
  return { data, headers, sheetName: 'Recipes' };
}

function generateGenericData(prompt: string): { data: Record<string, unknown>[]; headers: string[]; sheetName: string } | null {
  const words = prompt.replace(/[^a-zA-Z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['create','generate','make','build','excel','spreadsheet','sheet','table','with','that','has','containing','columns','rows','please','want','need','like','include','following','these','the','and','for','each','every','some','data','file','workbook','new','having'].includes(w.toLowerCase()));
  if (words.length < 2) return null;
  const headers = words.slice(0, 8); const count = parseRowCount(prompt, 15); const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const row: Record<string, unknown> = {};
    for (const h of headers) {
      const hLower = h.toLowerCase();
      if (/id|code|num/.test(hLower)) row[h] = `${h.substring(0, 3).toUpperCase()}-${String(i + 1).padStart(4, '0')}`;
      else if (/name|title|desc/.test(hLower)) row[h] = `${h} ${i + 1}`;
      else if (/date|time|created|updated/.test(hLower)) row[h] = randDate('2024-01-01', '2025-08-20');
      else if (/price|cost|amount|revenue|salary|budget|total|value/.test(hLower)) row[h] = randFloat(10, 10000);
      else if (/email|mail/.test(hLower)) row[h] = `user${i + 1}@example.com`;
      else if (/phone|mobile|tel/.test(hLower)) row[h] = genPhone();
      else if (/city|country|location|address|state/.test(hLower)) row[h] = /country/.test(hLower) ? pick(COUNTRIES) : pick(CITIES);
      else if (/status|state|stage/.test(hLower)) row[h] = pick(STATUSES);
      else if (/category|type|kind|group/.test(hLower)) row[h] = pick(CATEGORIES);
      else if (/score|rate|rating|percent|grade/.test(hLower)) row[h] = randFloat(0, 100);
      else if (/quantity|qty|count|number|units/.test(hLower)) row[h] = randInt(1, 100);
      else row[h] = `Value ${i + 1}`;
    }
    data.push(row);
  }
  const sheetName = headers.slice(0, 2).map(h => h.charAt(0).toUpperCase() + h.slice(1)).join(' ');
  return { data, headers, sheetName: sheetName || 'Data' };
}

// ===== AI-POWERED RESPONSE GENERATOR =====
async function callAI(systemPrompt: string, userMessage: string): Promise<string | null> {
  try {
    const zai = await getZAI();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      thinking: { type: 'disabled' },
    });
    return completion.choices[0]?.message?.content || null;
  } catch (err) {
    console.error('AI call failed:', err);
    return null;
  }
}

function buildSystemPrompt(dataContext: string | null, headers: string[]): string {
  const bt = String.fromCharCode(96); // backtick character
  const dataSection = dataContext
    ? "\n\n" + dataContext + "\n\nIMPORTANT: You have access to the REAL data above. When the user asks about their data, compute actual statistics, reference specific values, and provide accurate analysis. Use markdown tables for structured output. Be thorough and specific."
    : '';

  const colList = headers.length > 0 ? headers.map(h => bt + h + bt).join(', ') : 'none (no file uploaded)';

  return "You are an expert Excel Copilot AI assistant embedded in a web application. You help users with:\n\n" +
    "1. **DATA ANALYSIS** (when data is loaded): Provide deep statistical analysis using the ACTUAL data shown below. Reference real column names, real values, and compute real statistics. Use markdown tables. Be specific — mention actual numbers, not vague descriptions.\n\n" +
    "2. **EXCEL FORMULAS**: Generate accurate Excel formulas using the user's actual column names. Format formulas in triple-backtick excel code blocks.\n\n" +
    "3. **DATA CLEANING**: Suggest specific cleanup operations for the user's actual data. Reference real column names and real issues.\n\n" +
    "4. **GENERAL EXCEL HELP**: Answer questions about Excel features, functions, and best practices.\n\n" +
    "RESPONSE FORMAT RULES:\n" +
    "- Use markdown formatting (headers, tables, bold, code blocks)\n" +
    "- For Excel formulas, use triple-backtick excel code blocks\n" +
    "- For data analysis, use markdown tables with real computed values\n" +
    "- Be concise but thorough — aim for actionable insights\n" +
    "- When referencing columns, use backtick notation like " + bt + "ColumnName" + bt + "\n" +
    "- NEVER make up data that isn't in the dataset\n" +
    "- If asked about data not loaded, say you need them to upload it\n\n" +
    "Available columns: " + colList + "\n" +
    dataSection;
}

// ===== FAST LOCAL ANALYSIS (for common queries — no AI call needed) =====
function getRealSummary(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const bt = String.fromCharCode(96);
  const missingPct = ((stats.missingCells / stats.totalCells) * 100).toFixed(1);
  const dupPct = stats.totalRows > 0 ? ((stats.duplicateRows / stats.totalRows) * 100).toFixed(1) : '0';
  let colDetails = '';
  for (const col of stats.columns) {
    const icon = { string: 'Aa', number: '#', date: 'D', boolean: 'T/F', mixed: '~', empty: '...' }[col.type] || '?';
    const nullBar = '█'.repeat(Math.round((col.nullCount / Math.max(stats.totalRows, 1)) * 15)) + '░'.repeat(Math.max(0, 15 - Math.round((col.nullCount / Math.max(stats.totalRows, 1)) * 15)));
    let extraInfo = '';
    if (col.type === 'number' && data.length > 0) {
      const nums = getNumericValues(col.name, data);
      if (nums.length > 0) extraInfo = ' | Min: ' + formatNum(Math.min(...nums)) + ' | Max: ' + formatNum(Math.max(...nums)) + ' | Mean: ' + formatNum(mean(nums));
    }
    if (col.type === 'string' && data.length > 0) {
      const textVals = getTextValues(col.name, data);
      if (textVals.length > 0) { const top3 = mode(textVals).slice(0, 3); extraInfo = ' | Top: ' + top3.map(t => '"' + t.value + '" (' + t.count + ')').join(', '); }
    }
    colDetails += '| ' + bt + col.name + bt + ' | ' + icon + ' ' + col.type + ' | ' + col.nonNull + '/' + stats.totalRows + ' | ' + col.unique + ' unique | ' + nullBar + ' ' + col.nullCount + ' null |' + extraInfo + '|\n';
  }
  let quality = 'Good'; const issues: string[] = [];
  if (parseFloat(missingPct) > 10) { quality = 'Fair'; issues.push(missingPct + '% missing values'); }
  if (parseFloat(missingPct) > 25) quality = 'Poor';
  if (stats.duplicateRows > 0) issues.push(stats.duplicateRows + ' duplicate rows');
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(mixedCols.length + ' mixed-type columns');
  const emptyCols = stats.columns.filter(c => c.type === 'empty');
  if (emptyCols.length > 0) issues.push(emptyCols.length + ' empty columns');
  let correlationNote = '';
  if (data.length > 0) {
    const numCols = stats.columns.filter(c => c.type === 'number');
    if (numCols.length >= 2 && data.length >= 5) {
      const col1 = numCols[0].name; const col2 = numCols[1].name;
      const v1 = getNumericValues(col1, data); const v2 = getNumericValues(col2, data);
      const r = corrCol(v1, v2);
      const strength = Math.abs(r) > 0.7 ? 'strong' : Math.abs(r) > 0.4 ? 'moderate' : 'weak';
      correlationNote = '\n### Quick Correlation\n**' + bt + col1 + bt + ' vs ' + bt + col2 + bt + '**: r = ' + r.toFixed(3) + ' (' + strength + ' ' + (r > 0 ? 'positive' : 'negative') + ' correlation)';
    }
  }
  const issueStr = issues.length > 0 ? '**Issues Found:** ' + issues.join(', ') : '**No critical issues detected.**';
  return '## Dataset Summary — Real Analysis\n\n| Metric | Value |\n|--------|-------|\n| **Rows** | ' + stats.totalRows.toLocaleString() + ' |\n| **Columns** | ' + stats.totalCols + ' |\n| **Total Cells** | ' + stats.totalCells.toLocaleString() + ' |\n| **Missing Cells** | ' + stats.missingCells.toLocaleString() + ' (' + missingPct + '%) |\n| **Duplicate Rows** | ' + stats.duplicateRows + ' (' + dupPct + '%) |\n| **Data Quality** | ' + quality + ' |\n\n### Column Details (with real statistics)\n\n| Column | Type | Filled | Uniqueness | Nulls | Details |\n|--------|------|--------|-------------|-------|--------|\n' + colDetails + issueStr + correlationNote + '\n\n### Recommended Actions\n' + (issues.length > 0 ? issues.map(i => '- Fix: ' + i).join('\n') : '- Your data looks clean! Try deeper analysis like "Show top 10" or "Find patterns".') + '\n\nAsk me to **analyze specific columns**, **find correlations**, **detect outliers**, or **rank your data**!';
}

// ===== MAIN HANDLER =====
export async function POST(request: NextRequest) {
  try {
    const { message, stats, headers, data, chatHistory } = (await request.json()) as {
      message: string;
      stats: StatsInfo | null;
      headers: string[];
      data?: Record<string, unknown>[] | null;
      chatHistory?: { role: string; content: string }[];
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ response: 'Please type a question or instruction for me to help with.' });
    }

    const trimmed = message.trim();
    const lowerMsg = trimmed.toLowerCase();

    // === 1. EXCEL CREATION INTENT (no AI needed — local generator is better for this) ===
    const createIntent = detectCreateIntent(lowerMsg);
    if (createIntent) {
      const generated = generateExcelFromPrompt(trimmed);
      if (generated) {
        const previewRows = generated.data.slice(0, 3);
        const tableRows = previewRows.map(row => '| ' + generated.headers.map(h => String(row[h] ?? '')).join(' | ') + ' |').join('\n');
        const headerRow = '| ' + generated.headers.join(' | ') + ' |';
        const sepRow = '| ' + generated.headers.map(() => '---').join(' | ') + ' |';
        return NextResponse.json({
          response: "## Generated Excel: " + generated.sheetName + "\n\nI created a spreadsheet with **" + generated.data.length + " rows** and **" + generated.headers.length + " columns** based on your description.\n\n### Columns\n" + generated.headers.map(h => "- " + String.fromCharCode(96) + h + String.fromCharCode(96)).join("\n") + "\n\n### Preview (first 3 rows)\n" + headerRow + "\n" + sepRow + "\n" + tableRows + "\n\n### Download\nClick the button below to download the generated Excel file. You can then upload it for further analysis and cleaning!",
          generatedExcel: generated,
        });
      }
    }

    // === 2. GREETINGS — quick local response ===
    if (/^\s*(hello|hi|hey|howdy|greetings|good\s*(morning|afternoon|evening)|yo|sup|hola)\b/i.test(lowerMsg)) {
      if (!stats) {
        return NextResponse.json({ response: `# Welcome to Excel Copilot\n\nI'm your **AI-powered Excel assistant**. I can:\n\n- **Analyze** your uploaded data with real statistics\n- **Create** Excel spreadsheets from descriptions\n- **Generate** formulas using your actual column names\n- **Clean** and transform your data\n- **Detect** outliers, patterns, and correlations\n\n**Upload a spreadsheet** or ask me to **create one** for you!` });
      }
      return NextResponse.json({ response: `Hello! I can see you have **${stats.totalRows} rows** and **${stats.totalCols} columns** loaded (${headers.slice(0, 4).join(', ')}${headers.length > 4 ? '...' : ''}).\n\nI have **full access to your actual data** and can perform real analysis. Try asking:\n- **"Summarize my data"** — Full statistical overview\n- **"Analyze [column name]"** — Deep column insights\n- **"Find patterns"** — Cross-column correlations\n- **"Show top 10 by [column]"** — Ranked views\n- **"Detect anomalies"** — Statistical outlier detection\n- **"Create a pivot summary"** — Aggregation tables\n\nI compute real statistics from your data, not just generic advice!` });
    }

    // === 3. DATA-LOADED: Use AI for intelligent analysis ===
    if (stats && data && data.length > 0) {
      // Build compact data context for AI
      const dataContext = buildDataContext(stats, headers, data);

      // For "summarize" — use fast local analysis (it's already excellent)
      if (/^\s*(summar|overview|describe|tell me about|inspect|profile)/i.test(lowerMsg)) {
        return NextResponse.json({ response: getRealSummary(stats, headers, data) });
      }

      // For cleanup operations that should auto-apply
      if (lowerMsg.includes('trim') && lowerMsg.includes('whitespace')) {
        return NextResponse.json({
          response: `## Trim Whitespace\n\nTrimming leading/trailing spaces from all text columns in your **${stats.totalRows}-row** dataset.\n\nColumns affected: ${stats.columns.filter(c => c.type === 'string').map(c => '\\\u0060' + c.name + '\\\u0060').join(', ') || 'none (no text columns)'}\n\nApplying now...`,
          operation: 'trim_whitespace', operationLabel: 'Trim Whitespace',
        });
      }
      if (lowerMsg.includes('remove') && lowerMsg.includes('duplicate')) {
        return NextResponse.json({
          response: `## Remove Duplicates\n\nFound **${stats.duplicateRows}** duplicate rows out of **${stats.totalRows}** total rows (${((stats.duplicateRows / stats.totalRows) * 100).toFixed(1)}%).\n\nApplying removal now...`,
          operation: 'remove_duplicates', operationLabel: 'Remove Duplicates',
        });
      }
      if (lowerMsg.includes('remove') && lowerMsg.includes('empty')) {
        return NextResponse.json({
          response: `## Remove Empty Rows\n\nScanning all **${stats.totalRows}** rows for completely empty rows...\n\nApplying now...`,
          operation: 'remove_empty_rows', operationLabel: 'Remove Empty Rows',
        });
      }

      // === AI-POWERED: All other data queries go through real AI ===
      const systemPrompt = buildSystemPrompt(dataContext, headers);
      const aiResponse = await callAI(systemPrompt, trimmed);

      if (aiResponse) {
        return NextResponse.json({ response: aiResponse });
      }

      // Fallback to local if AI fails
      return NextResponse.json({ response: getDefaultFallback(stats, headers, data) });
    }

    // === 4. NO DATA LOADED: Use AI for general Excel questions ===
    try {
      const systemPrompt = buildSystemPrompt(null, headers);
      const aiResponse = await callAI(systemPrompt, trimmed);

      if (aiResponse) {
        return NextResponse.json({ response: aiResponse });
      }
    } catch (aiErr) {
      console.error('No-data AI failed, using fallback:', aiErr);
    }

    // Final fallback
    return NextResponse.json({ response: getDefaultNoDataFallback() });
  } catch (error) {
    console.error('Copilot error:', error);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

// ===== FALLBACK RESPONSES (used when AI is unavailable) =====
function getDefaultFallback(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const bt = String.fromCharCode(96);
  return "I'm analyzing your **" + stats.totalRows + "-row, " + stats.totalCols + "-column** dataset.\n\n### Quick Analysis\n" + stats.columns.map(c => "- " + bt + c.name + bt + ": " + c.type + " (" + c.nonNull + " filled, " + c.unique + " unique)").join("\n") + "\n\nTry asking me to:\n- **Summarize my data** \u2014 Full statistical overview\n- **Analyze [column name]** \u2014 Deep dive with statistics\n- **Show top 10 by [column]** \u2014 Ranked results\n- **Find correlations** \u2014 Cross-column analysis\n- **Detect anomalies** \u2014 Outlier detection\n- **Generate a formula** \u2014 Custom Excel formulas";
}
function getDefaultNoDataFallback(): string {
  return `I can help you with Excel! Here's what to try:\n\n### Create Excel Files\n- "Create an employee spreadsheet with 30 rows"\n- "Generate a sales report table"\n- "Make a budget tracker for 12 months"\n\n### Formula Help\n- "How does XLOOKUP work?"\n- "Generate a SUMIF formula"\n- "Explain pivot tables"\n\n### With Uploaded Data (Real AI Analysis)\n- Upload a file and I'll analyze it with real statistics\n- Deep column analysis, correlations, outlier detection\n- Custom formulas using your actual column names\n\n**Upload a spreadsheet** or **ask me to create one**!`;
}
