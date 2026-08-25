import { NextRequest, NextResponse } from 'next/server';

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

// ===== MAIN HANDLER =====
export async function POST(request: NextRequest) {
  try {
    const { message, stats, headers, data } = (await request.json()) as {
      message: string;
      stats: StatsInfo | null;
      headers: string[];
      data?: Record<string, unknown>[] | null;
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ response: 'Please type a question or instruction for me to help with.' });
    }

    const result = generateCopilotResponse(message.trim(), stats || null, headers || [], data || null);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Copilot error:', error);
    return NextResponse.json({ error: 'Failed to generate response' }, { status: 500 });
  }
}

// ===== DATA ANALYSIS HELPERS =====

function getNumericValues(colName: string, data: Record<string, unknown>[]): number[] {
  return data
    .map(r => Number(r[colName]))
    .filter(n => !isNaN(n));
}

function getTextValues(colName: string, data: Record<string, unknown>[]): string[] {
  return data
    .map(r => String(r[colName] ?? ''))
    .filter(v => v !== '' && v !== 'undefined' && v !== 'null');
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
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([value, count]) => ({ value, count }));
}

function corrCol(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const diffA = a[i] - ma;
    const diffB = b[i] - mb;
    num += diffA * diffB;
    da += diffA * diffA;
    db += diffB * diffB;
  }
  const denom = Math.sqrt(da * db);
  return denom === 0 ? 0 : num / denom;
}

function formatNum(n: number, decimals = 2): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// ===== EXCEL GENERATION ENGINE =====

function detectCreateIntent(msg: string): { type: string; params: Record<string, string> } | null {
  const lower = msg.toLowerCase();
  
  // Detect patterns like "create a spreadsheet with...", "generate an excel with...", "make a sheet with..."
  const createPatterns = [
    /(?:create|generate|make|build|produce|design)\s+(?:a\s+|an\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook|file)/i,
    /(?:create|generate|make|build|produce)\s+(?:me\s+)?(?:a\s+)?(?:new\s+)?(?:excel\s+)?(?:file|sheet|table)/i,
    /(?:i\s+(?:want|need)\s+(?:a|an)\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook)\s+(?:with|that\s+has|containing|for)/i,
    /(?:give\s+me|show\s+me|build\s+me)\s+(?:a\s+)?(?:an?\s+)?(?:excel\s+)?(?:spreadsheet|sheet|table|workbook)/i,
  ];

  for (const pattern of createPatterns) {
    if (pattern.test(lower)) {
      return { type: 'generic', params: { rawPrompt: msg } };
    }
  }

  return null;
}

function generateExcelFromPrompt(prompt: string): { data: Record<string, unknown>[]; headers: string[]; sheetName: string } | null {
  const lower = prompt.toLowerCase();

  // --- EMPLOYEE / STAFF data ---
  if (/employee|staff|worker|team|personnel|payroll/i.test(lower)) {
    return generateEmployeeData(prompt);
  }

  // --- SALES / REVENUE data ---
  if (/sale|revenue|income|profit|transaction|order|invoice/i.test(lower)) {
    return generateSalesData(prompt);
  }

  // --- INVENTORY / STOCK data ---
  if (/inventory|stock|product|catalog|warehouse|sku/i.test(lower)) {
    return generateInventoryData(prompt);
  }

  // --- BUDGET / EXPENSE data ---
  if (/budget|expense|cost|spending|financial|finance|account/i.test(lower)) {
    return generateBudgetData(prompt);
  }

  // --- SCHEDULE / CALENDAR / TIMELINE data ---
  if (/schedule|calendar|timeline|project plan|gantt|deadline|milestone/i.test(lower)) {
    return generateScheduleData(prompt);
  }

  // --- STUDENT / GRADE / EDUCATION data ---
  if (/student|grade|school|university|course|exam|mark|score|education/i.test(lower)) {
    return generateStudentData(prompt);
  }

  // --- CONTACT / CRM data ---
  if (/contact|customer|client|crm|lead|prospect|address|phone|email.*list/i.test(lower)) {
    return generateContactData(prompt);
  }

  // --- SURVEY / FEEDBACK data ---
  if (/survey|feedback|review|rating|questionnaire|poll|response/i.test(lower)) {
    return generateSurveyData(prompt);
  }

  // --- FITNESS / HEALTH data ---
  if (/fitness|health|workout|exercise|weight|calorie|step|heart|blood/i.test(lower)) {
    return generateFitnessData(prompt);
  }

  // --- RECIPE / MEAL / FOOD data ---
  if (/recipe|meal|food|nutrition|diet|menu|grocery|ingredient/i.test(lower)) {
    return generateRecipeData(prompt);
  }

  // --- GENERIC TABLE from description ---
  // Try to extract column names and generate random but realistic data
  return generateGenericData(prompt);
}

function parseRowCount(prompt: string, defaultCount = 20): number {
  const match = prompt.match(/(\d+)\s*(rows?|entries?|records?|items?|lines?|people?|students?|employees?)/i);
  if (match) {
    const count = parseInt(match[1], 10);
    return Math.min(Math.max(count, 1), 500);
  }
  return defaultCount;
}

const FIRST_NAMES = ['James','Mary','Robert','Patricia','John','Jennifer','Michael','Linda','David','Elizabeth','William','Barbara','Richard','Susan','Joseph','Jessica','Thomas','Sarah','Christopher','Karen','Charles','Lisa','Daniel','Nancy','Matthew','Betty','Anthony','Margaret','Mark','Sandra','Donald','Ashley','Steven','Kimberly','Andrew','Emily','Paul','Donna','Joshua','Michelle','Kenneth','Carol','Kevin','Amanda','Brian','Dorothy','George','Melissa','Timothy','Deborah'];
const LAST_NAMES = ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Rodriguez','Martinez','Hernandez','Lopez','Gonzalez','Wilson','Anderson','Thomas','Taylor','Moore','Jackson','Martin','Lee','Perez','Thompson','White','Harris','Sanchez','Clark','Ramirez','Lewis','Robinson','Walker','Young','Allen','King','Wright','Scott','Torres','Hill','Flores','Green','Adams','Nelson','Baker','Hall','Rivera','Campbell','Mitchell','Carter','Roberts'];
const COMPANIES = ['Acme Corp','TechStart Inc','Global Solutions','DataFlow Systems','CloudNine Tech','Pinnacle Labs','NovaTech','Synergy Corp','Quantum Dynamics','Apex Industries','Stellar Systems','Meridian Group','Vanguard Tech','Zenith Corp','Catalyst Solutions','FusionWorks','Prism Analytics','Orbit Systems','Nexus Digital','Beacon AI','Pulse Technologies','Crestview Corp','Ironclad Systems','Silverline Tech','Emerald Software'];
const DEPARTMENTS = ['Engineering','Sales','Marketing','Finance','HR','Operations','Product','Design','Legal','Support','Analytics','R&D','QA','Customer Success','Strategy'];
const CITIES = ['New York','San Francisco','Chicago','Austin','Seattle','Boston','Denver','Los Angeles','Miami','Portland','Atlanta','Dallas','Minneapolis','Phoenix','Nashville','Charlotte','San Diego','DC','Philadelphia','Detroit'];
const STATES = ['NY','CA','IL','TX','WA','MA','CO','CA','FL','OR','GA','TX','MN','AZ','TN','NC','CA','DC','PA','MI'];
const COUNTRIES = ['United States','United Kingdom','Canada','Germany','Australia','India','Brazil','Japan','France','Netherlands','Singapore','South Korea','Sweden','Switzerland','Ireland'];
const CURRENCIES = ['USD','EUR','GBP','JPY','CAD','AUD','INR','BRL','CNY','KRW'];
const STATUSES = ['Active','Inactive','Pending','Completed','In Progress','On Hold','Cancelled','Approved','Review','Draft'];
const CATEGORIES = ['Electronics','Clothing','Food & Beverage','Office Supplies','Software','Furniture','Healthcare','Education','Automotive','Entertainment','Travel','Consulting','Manufacturing','Logistics','Telecommunications'];
const PRODUCTS = ['Laptop Pro X1','Wireless Mouse','USB-C Hub','Mechanical Keyboard','27" Monitor','Webcam HD','Noise-Cancelling Headphones','Standing Desk','Ergonomic Chair','External SSD 1TB','Wireless Charger','Bluetooth Speaker','Smartphone Case','Screen Protector','Power Bank','Tablet Stand','USB Microphone','LED Desk Lamp','Cable Management Kit','Monitor Arm'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(n, arr.length));
}
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function randFloat(min: number, max: number, dec = 2): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(dec));
}
function randDate(start: string, end: string): string {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const d = new Date(s + Math.random() * (e - s));
  return d.toISOString().split('T')[0];
}
function genEmail(first: string, last: string): string {
  const domains = ['gmail.com','outlook.com','company.com','acme.co','tech.io','corp.net'];
  return `${first.toLowerCase()}.${last.toLowerCase()}@${pick(domains)}`;
}
function genPhone(): string {
  return `(${randInt(200,999)}) ${randInt(200,999)}-${randInt(1000,9999)}`;
}
function genId(): string {
  return `ID-${randInt(10000,99999)}`;
}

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
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    const dept = pick(DEPARTMENTS);
    const deptTitles = titles[dept] || ['Associate','Specialist','Coordinator'];
    const salaryBase = dept === 'Engineering' ? randInt(85, 185) : dept === 'Sales' ? randInt(55, 140) : dept === 'Finance' ? randInt(60, 150) : randInt(45, 120);
    data.push({
      'Employee ID': `EMP-${String(i + 1001).padStart(4, '0')}`,
      'First Name': first,
      'Last Name': last,
      'Email': genEmail(first, last),
      'Department': dept,
      'Title': pick(deptTitles),
      'Salary': salaryBase * 1000,
      'Hire Date': randDate('2015-01-01', '2025-06-15'),
      'City': pick(CITIES),
      'Status': pick(['Active', 'Active', 'Active', 'On Leave', 'Probation']),
    });
  }
  return { data, headers, sheetName: 'Employees' };
}

function generateSalesData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Order ID','Date','Customer','Product','Category','Quantity','Unit Price','Total','Discount','Final Amount','Payment Method','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const qty = randInt(1, 50);
    const unitPrice = randFloat(9.99, 499.99);
    const total = qty * unitPrice;
    const discount = Math.random() > 0.6 ? randFloat(5, 20) : 0;
    const finalAmt = total * (1 - discount / 100);
    data.push({
      'Order ID': `ORD-${String(i + 20001).padStart(5, '0')}`,
      'Date': randDate('2024-01-01', '2025-08-20'),
      'Customer': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      'Product': pick(PRODUCTS),
      'Category': pick(CATEGORIES),
      'Quantity': qty,
      'Unit Price': unitPrice,
      'Total': parseFloat(total.toFixed(2)),
      'Discount': discount > 0 ? `${discount}%` : '0%',
      'Final Amount': parseFloat(finalAmt.toFixed(2)),
      'Payment Method': pick(['Credit Card','PayPal','Bank Transfer','Cash','Invoice']),
      'Status': pick(['Completed','Completed','Completed','Pending','Shipped','Processing','Cancelled']),
    });
  }
  return { data, headers, sheetName: 'Sales' };
}

function generateInventoryData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['SKU','Product Name','Category','Unit Price','Cost','Quantity In Stock','Reorder Level','Supplier','Warehouse','Last Restocked','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const qty = randInt(0, 500);
    const reorderLevel = randInt(10, 50);
    data.push({
      'SKU': `SKU-${String(i + 10001).padStart(5, '0')}`,
      'Product Name': pick(PRODUCTS),
      'Category': pick(CATEGORIES),
      'Unit Price': randFloat(9.99, 299.99),
      'Cost': randFloat(5.00, 150.00),
      'Quantity In Stock': qty,
      'Reorder Level': reorderLevel,
      'Supplier': pick(COMPANIES),
      'Warehouse': pick(['Warehouse A','Warehouse B','Warehouse C','Main Distribution','East Coast Hub','West Coast Hub']),
      'Last Restocked': randDate('2025-01-01', '2025-08-15'),
      'Status': qty <= reorderLevel ? 'Low Stock' : qty === 0 ? 'Out of Stock' : 'In Stock',
    });
  }
  return { data, headers, sheetName: 'Inventory' };
}

function generateBudgetData(prompt: string) {
  const count = parseRowCount(prompt, 24);
  const headers = ['Month','Department','Budget Allocated','Actual Spend','Variance','Variance %','Category','Notes','Approval Status'];
  const months = ['Jan 2025','Feb 2025','Mar 2025','Apr 2025','May 2025','Jun 2025','Jul 2025','Aug 2025','Sep 2025','Oct 2025','Nov 2025','Dec 2025'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const allocated = randInt(10000, 200000);
    const variancePct = randFloat(-15, 25);
    const actual = allocated * (1 + variancePct / 100);
    data.push({
      'Month': pick(months),
      'Department': pick(DEPARTMENTS.slice(0, 10)),
      'Budget Allocated': allocated,
      'Actual Spend': parseFloat(actual.toFixed(2)),
      'Variance': parseFloat((allocated - actual).toFixed(2)),
      'Variance %': `${variancePct > 0 ? '+' : ''}${variancePct.toFixed(1)}%`,
      'Category': pick(['Operations','Marketing','Technology','Travel','Training','Equipment','Software','Subscriptions','Contractors','Events']),
      'Notes': pick(['','','Q4 planning','Annual review','Rebudgeted','One-time expense','Recurring','Seasonal adjustment']),
      'Approval Status': pick(['Approved','Approved','Approved','Pending Review','Under Review','Finalized']),
    });
  }
  return { data, headers, sheetName: 'Budget' };
}

function generateScheduleData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['Task ID','Task Name','Assignee','Start Date','End Date','Duration (Days)','Priority','Status','Dependencies','Completion %'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const start = randDate('2025-07-01', '2025-10-01');
    const dur = randInt(2, 30);
    const startD = new Date(start);
    const endD = new Date(startD.getTime() + dur * 86400000);
    data.push({
      'Task ID': `TSK-${String(i + 1).padStart(3, '0')}`,
      'Task Name': pick(['Design UI mockups','API development','Database migration','User testing','Documentation','Code review','Deployment','Sprint planning','Client meeting','Performance testing','Security audit','Data backup','Feature rollout','Bug fixes','Release notes','Stakeholder presentation','Training session','Onboarding setup','Integration testing','Load testing']),
      'Assignee': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      'Start Date': start,
      'End Date': endD.toISOString().split('T')[0],
      'Duration (Days)': dur,
      'Priority': pick(['High','Medium','Medium','Low','Critical','High']),
      'Status': pick(['Not Started','In Progress','In Progress','Completed','Blocked','On Hold']),
      'Dependencies': i > 0 ? `TSK-${String(randInt(1, Math.max(1, i))).padStart(3, '0')}` : 'None',
      'Completion %': `${pick([0,0,10,25,50,75,90,100])}%`,
    });
  }
  return { data, headers, sheetName: 'Project Schedule' };
}

function generateStudentData(prompt: string) {
  const count = parseRowCount(prompt, 25);
  const headers = ['Student ID','Name','Grade','Math','Science','English','History','Art','Average','Total','Grade Letter','Status'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const math = randInt(40, 100);
    const science = randInt(35, 100);
    const english = randInt(45, 100);
    const history = randInt(40, 98);
    const art = randInt(50, 100);
    const avg = (math + science + english + history + art) / 5;
    const gradeLetter = avg >= 90 ? 'A' : avg >= 80 ? 'B' : avg >= 70 ? 'C' : avg >= 60 ? 'D' : 'F';
    data.push({
      'Student ID': `STU-${String(i + 1001).padStart(4, '0')}`,
      'Name': `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      'Grade': pick(['9th','10th','11th','12th']),
      'Math': math,
      'Science': science,
      'English': english,
      'History': history,
      'Art': art,
      'Average': parseFloat(avg.toFixed(1)),
      'Total': math + science + english + history + art,
      'Grade Letter': gradeLetter,
      'Status': gradeLetter === 'F' ? 'Failing' : avg < 70 ? 'At Risk' : 'Passing',
    });
  }
  return { data, headers, sheetName: 'Student Grades' };
}

function generateContactData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Contact ID','Name','Email','Phone','Company','Title','City','Country','Lead Source','Last Contact','Deal Value','Stage'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    data.push({
      'Contact ID': `CON-${String(i + 5001).padStart(4, '0')}`,
      'Name': `${first} ${last}`,
      'Email': genEmail(first, last),
      'Phone': genPhone(),
      'Company': pick(COMPANIES),
      'Title': pick(['CEO','CTO','VP Sales','Director','Manager','Analyst','Consultant','Founder','COO','CFO']),
      'City': pick(CITIES),
      'Country': pick(COUNTRIES),
      'Lead Source': pick(['Website','Referral','LinkedIn','Conference','Cold Outreach','Webinar','Partner','Advertisement']),
      'Last Contact': randDate('2025-01-01', '2025-08-20'),
      'Deal Value': Math.random() > 0.3 ? randInt(5000, 500000) : 0,
      'Stage': pick(['Prospect','Qualified','Proposal','Negotiation','Closed Won','Closed Lost','Nurturing']),
    });
  }
  return { data, headers, sheetName: 'Contacts' };
}

function generateSurveyData(prompt: string) {
  const count = parseRowCount(prompt, 30);
  const headers = ['Response ID','Date','Overall Satisfaction','Ease of Use','Customer Support','Value for Money','NPS Score','Would Recommend','Feature Most Liked','Biggest Pain Point','Comments'];
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    data.push({
      'Response ID': `SUR-${String(i + 3001).padStart(4, '0')}`,
      'Date': randDate('2025-01-01', '2025-08-15'),
      'Overall Satisfaction': pick(['Very Satisfied','Satisfied','Neutral','Dissatisfied','Very Dissatisfied']),
      'Ease of Use': randInt(1, 5),
      'Customer Support': randInt(1, 5),
      'Value for Money': randInt(1, 5),
      'NPS Score': randInt(0, 10),
      'Would Recommend': pick(['Yes','Yes','Yes','Maybe','No']),
      'Feature Most Liked': pick(['Dashboard','Reports','API Integration','Mobile App','Automation','Collaboration','Custom Fields','Analytics']),
      'Biggest Pain Point': pick(['Slow loading','Missing features','Complex setup','Pricing','Limited integrations','Learning curve','No offline mode','Data export issues']),
      'Comments': Math.random() > 0.4 ? pick(['Great product!','Could use improvement','Love the new update','Needs better documentation','Excellent support team','Too expensive for small teams','Would like more templates','Integration with Slack would be nice','The UI is intuitive','Response time is good'],'') : '',
    });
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
    const duration = randInt(20, 90);
    const calories = duration * randInt(5, 15);
    const isCardio = ['Running','Cycling','Swimming','HIIT','Walking','Rowing','Jump Rope'].includes(exercise);
    baseWeight += randFloat(-0.3, 0.2);
    data.push({
      'Date': randDate('2025-06-01', '2025-08-20'),
      'Exercise': exercise,
      'Duration (min)': duration,
      'Calories Burned': calories,
      'Steps': isCardio ? randInt(3000, 15000) : randInt(1000, 5000),
      'Distance (km)': isCardio ? parseFloat((duration * randFloat(0.05, 0.2)).toFixed(1)) : 0,
      'Heart Rate Avg': randInt(90, 165),
      'Heart Rate Max': randInt(140, 195),
      'Sleep Hours': parseFloat((randFloat(5.5, 9.0)).toFixed(1)),
      'Water Intake (L)': parseFloat((randFloat(1.5, 4.0)).toFixed(1)),
      'Weight (kg)': parseFloat(baseWeight.toFixed(1)),
      'Notes': pick(['','Felt great','Tired','New personal best','Easy session','Need more rest','Morning session','With training partner','','Post-workout meal skipped']),
    });
  }
  return { data, headers, sheetName: 'Fitness Tracker' };
}

function generateRecipeData(prompt: string) {
  const count = parseRowCount(prompt, 20);
  const headers = ['Recipe ID','Recipe Name','Category','Cuisine','Prep Time (min)','Cook Time (min)','Servings','Calories Per Serving','Protein (g)','Carbs (g)','Fat (g)','Ingredients','Difficulty','Rating'];
  const data: Record<string, unknown>[] = [];
  const recipes = [
    { name: 'Grilled Chicken Salad', cuisine: 'American' },
    { name: 'Spaghetti Bolognese', cuisine: 'Italian' },
    { name: 'Chicken Tikka Masala', cuisine: 'Indian' },
    { name: 'Sushi Roll Platter', cuisine: 'Japanese' },
    { name: 'Beef Tacos', cuisine: 'Mexican' },
    { name: 'Pad Thai', cuisine: 'Thai' },
    { name: 'Caesar Salad', cuisine: 'French' },
    { name: 'Falafel Wrap', cuisine: 'Mediterranean' },
    { name: 'Beef Stew', cuisine: 'Irish' },
    { name: 'Stir Fry Noodles', cuisine: 'Chinese' },
    { name: 'Fish and Chips', cuisine: 'British' },
    { name: 'Mushroom Risotto', cuisine: 'Italian' },
    { name: 'Greek Salad', cuisine: 'Greek' },
    { name: 'Tom Yum Soup', cuisine: 'Thai' },
    { name: 'Kimchi Fried Rice', cuisine: 'Korean' },
  ];
  for (let i = 0; i < count; i++) {
    const recipe = recipes[i % recipes.length];
    data.push({
      'Recipe ID': `RCP-${String(i + 1).padStart(3, '0')}`,
      'Recipe Name': i < recipes.length ? recipe.name : `${pick(['Grilled','Baked','Roasted','Pan-seared'])} ${pick(['Salmon','Lamb','Tofu','Shrimp','Pork'])} with ${pick(['Herbs','Vegetables','Rice','Pasta','Quinoa'])}`,
      'Category': pick(['Main Course','Appetizer','Soup','Salad','Dessert','Side Dish','Breakfast']),
      'Cuisine': recipe.cuisine,
      'Prep Time (min)': randInt(5, 45),
      'Cook Time (min)': randInt(10, 90),
      'Servings': randInt(1, 8),
      'Calories Per Serving': randInt(150, 800),
      'Protein (g)': randInt(5, 60),
      'Carbs (g)': randInt(10, 80),
      'Fat (g)': randInt(3, 45),
      'Ingredients': pickN(['Chicken breast','Olive oil','Garlic','Onion','Tomatoes','Rice','Bell peppers','Cheese','Lemon','Basil','Ginger','Soy sauce','Coconut milk','Chickpeas','Spinach'], randInt(4, 8)).join(', '),
      'Difficulty': pick(['Easy','Easy','Medium','Medium','Hard']),
      'Rating': parseFloat(randFloat(3.0, 5.0).toFixed(1)),
    });
  }
  return { data, headers, sheetName: 'Recipes' };
}

function generateGenericData(prompt: string): { data: Record<string, unknown>[]; headers: string[]; sheetName: string } | null {
  // Try to extract column-like words from the prompt
  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !['create','generate','make','build','excel','spreadsheet','sheet','table','with','that','has','containing','columns','rows','please','want','need','like','include','following','these','the','and','for','each','every','some','data','file','workbook','new','having'].includes(w.toLowerCase()));

  if (words.length < 2) return null;

  const headers = words.slice(0, 8);
  const count = parseRowCount(prompt, 15);
  const data: Record<string, unknown>[] = [];

  for (let i = 0; i < count; i++) {
    const row: Record<string, unknown> = {};
    for (const h of headers) {
      const hLower = h.toLowerCase();
      if (/id|code|num/.test(hLower)) {
        row[h] = `${h.substring(0, 3).toUpperCase()}-${String(i + 1).padStart(4, '0')}`;
      } else if (/name|title|desc/.test(hLower)) {
        row[h] = `${h} ${i + 1}`;
      } else if (/date|time|created|updated/.test(hLower)) {
        row[h] = randDate('2024-01-01', '2025-08-20');
      } else if (/price|cost|amount|revenue|salary|budget|total|value/.test(hLower)) {
        row[h] = randFloat(10, 10000);
      } else if (/email|mail/.test(hLower)) {
        row[h] = `user${i + 1}@example.com`;
      } else if (/phone|mobile|tel/.test(hLower)) {
        row[h] = genPhone();
      } else if (/city|country|location|address|state/.test(hLower)) {
        row[h] = /country/.test(hLower) ? pick(COUNTRIES) : pick(CITIES);
      } else if (/status|state|stage/.test(hLower)) {
        row[h] = pick(STATUSES);
      } else if (/category|type|kind|group/.test(hLower)) {
        row[h] = pick(CATEGORIES);
      } else if (/score|rate|rating|percent|grade/.test(hLower)) {
        row[h] = randFloat(0, 100);
      } else if (/quantity|qty|count|number|units/.test(hLower)) {
        row[h] = randInt(1, 100);
      } else {
        row[h] = `Value ${i + 1}`;
      }
    }
    data.push(row);
  }

  const sheetName = headers.slice(0, 2).map(h => h.charAt(0).toUpperCase() + h.slice(1)).join(' ');
  return { data, headers, sheetName: sheetName || 'Data' };
}

// ===== MAIN RESPONSE GENERATOR =====

function generateCopilotResponse(message: string, stats: StatsInfo | null, headers: string[], data: Record<string, unknown>[] | null): CopilotResult {
  const lowerMsg = message.toLowerCase();

  // 1. Check if user wants to CREATE a new Excel
  const createIntent = detectCreateIntent(lowerMsg);
  if (createIntent) {
    const generated = generateExcelFromPrompt(message);
    if (generated) {
      const previewRows = generated.data.slice(0, 3);
      const tableRows = previewRows.map(row =>
        '| ' + generated.headers.map(h => String(row[h] ?? '')).join(' | ') + ' |'
      ).join('\n');
      const headerRow = '| ' + generated.headers.join(' | ') + ' |';
      const sepRow = '| ' + generated.headers.map(() => '---').join(' | ') + ' |';

      return {
        response: `## Generated Excel: ${generated.sheetName}

I created a spreadsheet with **${generated.data.length} rows** and **${generated.headers.length} columns** based on your description.

### Columns
${generated.headers.map(h => '- `' + h + '`').join('\n')}

### Preview (first 3 rows)
${headerRow}
${sepRow}
${tableRows}

### Download
Click the button below to download the generated Excel file. You can then upload it for further analysis and cleaning!`,
        generatedExcel: generated,
      };
    }
  }

  // 2. Greetings
  if (/^\s*(hello|hi|hey|howdy|greetings|good\s*(morning|afternoon|evening)|yo|sup|hola)\b/i.test(lowerMsg)) {
    if (!stats) {
      return { response: getWelcomeResponse() };
    }
    return { response: `Hello! I can see you have **${stats.totalRows} rows** and **${stats.totalCols} columns** loaded (${headers.slice(0, 4).join(', ')}${headers.length > 4 ? '...' : ''}).

I can perform **deep analysis** on your data — try asking:
- **"Summarize my data"** — Full statistical overview
- **"Analyze [column name]"** — Deep column insights
- **"Find patterns"** — Cross-column correlations
- **"Show top 10 by [column]"** — Ranked views
- **"Detect anomalies"** — Statistical outlier detection
- **"Create a pivot summary"** — Aggregation tables

I have access to your actual data and can compute real statistics, not just generic advice!` };
  }

  // 3. Help
  if (lowerMsg.includes('help') || lowerMsg.includes('what can you do') || lowerMsg.includes('features') || lowerMsg.includes('capability')) {
    return { response: getHelpResponse(stats, headers) };
  }

  // 4. If no data loaded
  if (!stats) {
    return { response: getNoDataResponse(lowerMsg) };
  }

  // ===== WITH DATA — REAL ANALYSIS =====

  // 5. SUMMARIZE with REAL statistics
  if (lowerMsg.includes('summar') || lowerMsg.includes('overview') || lowerMsg.includes('describe') || lowerMsg.includes('tell me about') || lowerMsg.includes('inspect') || lowerMsg.includes('profile')) {
    return { response: getRealSummary(stats, headers, data) };
  }

  // 6. Analyze specific column
  if (lowerMsg.includes('analyze') && (lowerMsg.includes('column') || headers.some(h => lowerMsg.includes(h.toLowerCase())))) {
    const mentionedCol = headers.find(h => lowerMsg.includes(h.toLowerCase()));
    if (mentionedCol && data) {
      return { response: getRealColumnAnalysis(mentionedCol, stats, data) };
    }
  }

  // 7. Column-specific queries
  if (headers.some(h => lowerMsg.includes(h.toLowerCase()))) {
    const mentionedCol = headers.find(h => lowerMsg.includes(h.toLowerCase()));
    if (mentionedCol && data) {
      return { response: getRealColumnAnalysis(mentionedCol, stats, data) };
    }
  }

  // 8. Top N / ranking queries
  if (/(?:top|bottom|highest|lowest|greatest|most|least|best|worst|largest|smallest|maximum|minimum|max|min)/i.test(lowerMsg)) {
    if (data && data.length > 0) {
      return { response: getRankingResponse(lowerMsg, stats, headers, data) };
    }
  }

  // 9. Average / mean / median queries
  if (/(?:average|mean|median|typical|midpoint)/i.test(lowerMsg)) {
    if (data && data.length > 0) {
      return { response: getAggregationResponse(lowerMsg, stats, headers, data) };
    }
  }

  // 10. Count / how many / frequency queries
  if (/(?:count|how many|frequency|distribution|breakdown|split|proportion|percentage)/i.test(lowerMsg)) {
    if (data && data.length > 0) {
      return { response: getDistributionResponse(lowerMsg, stats, headers, data) };
    }
  }

  // 11. Correlation / relationship / pattern queries
  if (/(?:correlat|relationship|pattern|trend|depend|associat|connect)/i.test(lowerMsg)) {
    if (data && data.length > 0) {
      return { response: getCorrelationResponse(stats, headers, data) };
    }
  }

  // 12. Find / search / filter queries
  if (/(?:find|search|filter|show|which|where|what rows|what values|list)/i.test(lowerMsg) && data && data.length > 0) {
    return { response: getSearchResponse(message, stats, headers, data) };
  }

  // 13. COPILOT function syntax
  if (lowerMsg.includes('copilot(') || lowerMsg.includes('copilot function') || lowerMsg.includes('=copilot')) {
    return { response: getCOPILOTResponse(stats, headers) };
  }

  // 14. Formula generation
  if (lowerMsg.includes('formula') || lowerMsg.includes('lookup') || lowerMsg.includes('vlookup') || lowerMsg.includes('xlookup') || lowerMsg.includes('index') || lowerMsg.includes('match') || lowerMsg.includes('if(') || lowerMsg.includes('sumif') || lowerMsg.includes('countif') || lowerMsg.includes('averageif') || lowerMsg.includes('concat') || lowerMsg.includes('textjoin')) {
    return { response: getFormulaResponse(lowerMsg, stats, headers) };
  }

  // 15. Data cleanup
  if (lowerMsg.includes('clean') || lowerMsg.includes('trim') || lowerMsg.includes('whitespace') || lowerMsg.includes('remove blank') || lowerMsg.includes('remove empty') || lowerMsg.includes('standardize') || lowerMsg.includes('format') || lowerMsg.includes('fix')) {
    if (lowerMsg.includes('trim') && lowerMsg.includes('whitespace') && stats) {
      const response = getCleanupResponse(lowerMsg, stats, headers);
      return { response, operation: 'trim_whitespace', operationLabel: 'Trim Whitespace' };
    }
    if (lowerMsg.includes('remove empty') && stats) {
      const response = getCleanupResponse(lowerMsg, stats, headers);
      return { response, operation: 'remove_empty_rows', operationLabel: 'Remove Empty Rows' };
    }
    return { response: getCleanupResponse(lowerMsg, stats, headers) };
  }

  // 16. Duplicate handling
  if (lowerMsg.includes('duplicate') || lowerMsg.includes('dedup') || lowerMsg.includes('unique')) {
    if (stats && stats.duplicateRows > 0 && (lowerMsg.includes('remove') || lowerMsg.includes('dedup') || lowerMsg.includes('find and remove'))) {
      const response = getDuplicateResponse(stats, headers);
      return { response, operation: 'remove_duplicates', operationLabel: 'Remove Duplicates' };
    }
    return { response: getDuplicateResponse(stats, headers) };
  }

  // 17. Anomaly / outlier detection
  if (lowerMsg.includes('anomal') || lowerMsg.includes('outlier')) {
    if (data && data.length > 0) {
      return { response: getRealOutlierResponse(stats, headers, data) };
    }
    return { response: getAnomalyResponse(stats, headers) };
  }

  // 18. Date handling
  if (lowerMsg.includes('date') || lowerMsg.includes('time') || lowerMsg.includes('timestamp')) {
    return { response: getDateResponse(lowerMsg, stats, headers) };
  }

  // 19. Text manipulation
  if (lowerMsg.includes('text') || lowerMsg.includes('split') || lowerMsg.includes('extract') || lowerMsg.includes('concat') || lowerMsg.includes('upper') || lowerMsg.includes('lower') || lowerMsg.includes('proper') || lowerMsg.includes('capitalize') || lowerMsg.includes('separate') || lowerMsg.includes('combine')) {
    return { response: getTextResponse(lowerMsg, stats, headers) };
  }

  // 20. Pivot table
  if (lowerMsg.includes('pivot') || lowerMsg.includes('cross tab') || lowerMsg.includes('crosstab') || lowerMsg.includes('pivot summary')) {
    if (data && data.length > 0) {
      return { response: getRealPivotResponse(stats, headers, data) };
    }
    return { response: getPivotResponse(stats, headers) };
  }

  // 21. Chart / visualization
  if (lowerMsg.includes('chart') || lowerMsg.includes('graph') || lowerMsg.includes('visual') || lowerMsg.includes('plot') || lowerMsg.includes('dashboard')) {
    return { response: getChartResponse(stats, headers) };
  }

  // 22. Scenario / what-if
  if (lowerMsg.includes('scenario') || lowerMsg.includes('what if') || lowerMsg.includes('forecast') || lowerMsg.includes('predict') || lowerMsg.includes('projection') || lowerMsg.includes('trend')) {
    return { response: getScenarioResponse(stats, headers) };
  }

  // 23. Compare
  if (lowerMsg.includes('compare') || lowerMsg.includes('difference') || lowerMsg.includes('vs') || lowerMsg.includes('versus') || lowerMsg.includes('between')) {
    return { response: getCompareResponse(stats, headers) };
  }

  // 24. Row/column/field queries
  if (lowerMsg.includes('column') || lowerMsg.includes('row') || lowerMsg.includes('field')) {
    return { response: getColumnResponse(lowerMsg, stats, headers) };
  }

  // 25. Default — smart response with real data awareness
  return { response: getDefaultResponseWithData(stats, headers, data) };
}

// ===== REAL DATA ANALYSIS RESPONSES =====

function getRealSummary(stats: StatsInfo, headers: string[], data: Record<string, unknown>[] | null): string {
  const missingPct = ((stats.missingCells / stats.totalCells) * 100).toFixed(1);
  const dupPct = stats.totalRows > 0 ? ((stats.duplicateRows / stats.totalRows) * 100).toFixed(1) : '0';

  let colDetails = '';
  for (const col of stats.columns) {
 const icon = { string: 'Aa', number: '#', date: 'D', boolean: 'T/F', mixed: '~', empty: '...' }[col.type] || '?';
    const nullBar = '\u2588'.repeat(Math.round((col.nullCount / Math.max(stats.totalRows, 1)) * 15)) + '\u2591'.repeat(Math.max(0, 15 - Math.round((col.nullCount / Math.max(stats.totalRows, 1)) * 15)));
    let extraInfo = '';

    // Add real statistics for numeric columns
    if (col.type === 'number' && data && data.length > 0) {
      const nums = getNumericValues(col.name, data);
      if (nums.length > 0) {
        extraInfo = ` | Min: ${formatNum(Math.min(...nums))} | Max: ${formatNum(Math.max(...nums))} | Mean: ${formatNum(mean(nums))}`;
      }
    }
    // Add top values for text columns
    if (col.type === 'string' && data && data.length > 0) {
      const textVals = getTextValues(col.name, data);
      if (textVals.length > 0) {
        const top3 = mode(textVals).slice(0, 3);
        extraInfo = ` | Top: ${top3.map(t => `"${t.value}" (${t.count})`).join(', ')}`;
      }
    }

    colDetails += `| \`${col.name}\` | ${icon} ${col.type} | ${col.nonNull}/${stats.totalRows} | ${col.unique} unique | ${nullBar} ${col.nullCount} null |${extraInfo} |\n`;
  }

  // Quality assessment
  let quality = 'Good';
  const issues: string[] = [];
  if (parseFloat(missingPct) > 10) { quality = 'Fair'; issues.push(`${missingPct}% missing values`); }
  if (parseFloat(missingPct) > 25) { quality = 'Poor'; }
  if (stats.duplicateRows > 0) issues.push(`${stats.duplicateRows} duplicate rows`);
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(`${mixedCols.length} mixed-type columns`);
  const emptyCols = stats.columns.filter(c => c.type === 'empty');
  if (emptyCols.length > 0) issues.push(`${emptyCols.length} empty columns`);

  // Compute real numeric column correlations if 2+ numeric columns
  let correlationNote = '';
  if (data) {
    const numCols = stats.columns.filter(c => c.type === 'number');
    if (numCols.length >= 2 && data.length >= 5) {
      const col1 = numCols[0].name;
      const col2 = numCols[1].name;
      const v1 = getNumericValues(col1, data);
      const v2 = getNumericValues(col2, data);
      const r = corrCol(v1, v2);
      const strength = Math.abs(r) > 0.7 ? 'strong' : Math.abs(r) > 0.4 ? 'moderate' : 'weak';
      const dir = r > 0 ? 'positive' : 'negative';
      correlationNote = `\n### Quick Correlation\n**\`${col1}\` vs \`${col2}\`**: r = ${r.toFixed(3)} (${strength} ${dir} correlation)`;
    }
  }

  const issueStr = issues.length > 0 ? `**Issues Found:** ${issues.join(', ')}` : '**No critical issues detected.**';

  return `## Dataset Summary — Real Analysis

| Metric | Value |
|--------|-------|
| **Rows** | ${stats.totalRows.toLocaleString()} |
| **Columns** | ${stats.totalCols} |
| **Total Cells** | ${stats.totalCells.toLocaleString()} |
| **Missing Cells** | ${stats.missingCells.toLocaleString()} (${missingPct}%) |
| **Duplicate Rows** | ${stats.duplicateRows} (${dupPct}%) |
| **Data Quality** | ${quality} |

### Column Details (with real statistics)

| Column | Type | Filled | Uniqueness | Nulls | Details |
|--------|------|--------|-------------|-------|--------|
${colDetails}
${issueStr}${correlationNote}

### Recommended Actions
${issues.length > 0 ? issues.map(i => '- Fix: ' + i).join('\n') : '- Your data looks clean! Try deeper analysis like "Show top 10" or "Find patterns".'}

Ask me to **analyze specific columns**, **find correlations**, **detect outliers**, or **rank your data**!`;
}

function getRealColumnAnalysis(colName: string, stats: StatsInfo, data: Record<string, unknown>[]): string {
  const colStats = stats.columns.find(c => c.name === colName);
  if (!colStats) {
    return `Column \`${colName}\` not found. Available columns: ${stats.columns.map(c => '`' + c.name + '`').join(', ')}`;
  }

  const fillPct = ((colStats.nonNull / stats.totalRows) * 100).toFixed(1);
  const uniqPct = colStats.nonNull > 0 ? ((colStats.unique / colStats.nonNull) * 100).toFixed(1) : '0';

  let analysis = `## Deep Analysis: \`${colName}\`

| Property | Value |
|----------|-------|
| **Type** | ${colStats.type} |
| **Filled** | ${colStats.nonNull} / ${stats.totalRows} (${fillPct}%) |
| **Missing** | ${colStats.nullCount} |
| **Unique Values** | ${colStats.unique} (${uniqPct}% of filled) |

### Sample Values
${colStats.sampleValues.map(v => '- `' + v + '`').join('\n')}
\n`;

  if (colStats.type === 'number') {
    const nums = getNumericValues(colName, data);
    if (nums.length > 0) {
      const sorted = [...nums].sort((a, b) => a - b);
      analysis += `### Statistical Summary

| Statistic | Value |
|-----------|-------|
| **Mean** | ${formatNum(mean(nums))} |
| **Median** | ${formatNum(median(nums))} |
| **Std Dev** | ${formatNum(stddev(nums))} |
| **Min** | ${formatNum(sorted[0])} |
| **Max** | ${formatNum(sorted[sorted.length - 1])} |
| **Q1 (25th)** | ${formatNum(percentile(nums, 25))} |
| **Q3 (75th)** | ${formatNum(percentile(nums, 75))} |
| **IQR** | ${formatNum(percentile(nums, 75) - percentile(nums, 25))} |
| **Range** | ${formatNum(sorted[sorted.length - 1] - sorted[0])} |

### Distribution
`;
      // Histogram buckets
      const bucketCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(nums.length))));
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      const bucketSize = (max - min) / bucketCount || 1;
      const buckets: { range: string; count: number; bar: string }[] = [];
      for (let i = 0; i < bucketCount; i++) {
        const lo = min + i * bucketSize;
        const hi = lo + bucketSize;
        const count = nums.filter(n => i === bucketCount - 1 ? n >= lo && n <= hi : n >= lo && n < hi).length;
        const maxCount = nums.length;
        const barLen = Math.round((count / maxCount) * 30);
        buckets.push({
          range: `${formatNum(lo)} - ${formatNum(hi)}`,
          count,
          bar: '\u2588'.repeat(barLen),
        });
      }
      for (const b of buckets) {
        analysis += `${b.range} | ${b.bar} ${b.count}\n`;
      }

      // Outlier detection
      const q1 = percentile(nums, 25);
      const q3 = percentile(nums, 75);
      const iqr = q3 - q1;
      const lower = q1 - 1.5 * iqr;
      const upper = q3 + 1.5 * iqr;
      const outliers = nums.filter(n => n < lower || n > upper);
      if (outliers.length > 0) {
        analysis += `\n### Outliers (IQR Method)\n${outliers.length} values outside [${formatNum(lower)}, ${formatNum(upper)}]:\n`;
        for (const o of outliers.slice(0, 10)) {
          analysis += `- **${formatNum(o)}** ${o < lower ? '(below Q1-1.5*IQR)' : '(above Q3+1.5*IQR)'}\n`;
        }
        if (outliers.length > 10) analysis += `...and ${outliers.length - 10} more\n`;
      } else {
        analysis += `\n### Outliers\nNo outliers detected using IQR method.\n`;
      }
    }
  } else if (colStats.type === 'string') {
    const textVals = getTextValues(colName, data);
    if (textVals.length > 0) {
      const topValues = mode(textVals);
      analysis += `### Value Distribution (Top 10)\n\n| Value | Count | % of Total | Bar |\n|-------|-------|------------|-----|\n`;
      for (let i = 0; i < Math.min(10, topValues.length); i++) {
        const pct = ((topValues[i].count / textVals.length) * 100).toFixed(1);
        const barLen = Math.round((topValues[i].count / topValues[0].count) * 25);
        analysis += `| ${topValues[i].value} | ${topValues[i].count} | ${pct}% | ${'\u2588'.repeat(barLen)} |\n`;
      }

      // Length analysis
      const lengths = textVals.map(v => v.length);
      analysis += `\n### Text Length Analysis\n| Stat | Value |\n|------|-------|
| **Min Length** | ${Math.min(...lengths)} chars |
| **Max Length** | ${Math.max(...lengths)} chars |
| **Avg Length** | ${formatNum(mean(lengths), 1)} chars |
| **Empty/Whitespace Only** | ${colStats.nullCount} |\n`;

      // Check for potential issues
      const hasLeadingSpace = textVals.some(v => v !== v.trimStart());
      const hasTrailingSpace = textVals.some(v => v !== v.trimEnd());
      const hasMixedCase = textVals.some(v => v !== v.toLowerCase() && v !== v.toUpperCase() && v !== v.replace(/\b\w/g, c => c.toUpperCase()));
      const hasSpecialChars = textVals.some(v => /[\x00-\x1F\x7F-\x9F]/.test(v));
      if (hasLeadingSpace || hasTrailingSpace || hasMixedCase || hasSpecialChars) {
        analysis += `\n### Quality Issues\n`;
        if (hasLeadingSpace) analysis += '- Has leading whitespace\n';
        if (hasTrailingSpace) analysis += '- Has trailing whitespace\n';
        if (hasMixedCase) analysis += '- Inconsistent capitalization\n';
        if (hasSpecialChars) analysis += '- Contains non-printable characters\n';
      }
    }
  } else if (colStats.type === 'date') {
    const vals = data.map(r => String(r[colName] ?? '')).filter(v => v && v !== 'undefined' && v !== 'null');
    if (vals.length > 0) {
      const dates = vals.map(v => new Date(v).getTime()).filter(t => !isNaN(t));
      if (dates.length > 0) {
        const minD = new Date(Math.min(...dates));
        const maxD = new Date(Math.max(...dates));
        const diffDays = Math.round((maxD.getTime() - minD.getTime()) / 86400000);
        analysis += `### Date Range\n| Stat | Value |\n|------|-------|\n| **Earliest** | ${minD.toISOString().split('T')[0]} |\n| **Latest** | ${maxD.toISOString().split('T')[0]} |\n| **Span** | ${diffDays} days (${(diffDays / 365.25).toFixed(1)} years) |\n`;

        // Monthly distribution
        const monthCounts = new Map<string, number>();
        for (const d of dates) {
          const key = new Date(d).toISOString().substring(0, 7); // YYYY-MM
          monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
        }
        const sortedMonths = [...monthCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        if (sortedMonths.length <= 24) {
          analysis += `\n### Monthly Distribution\n`;
          const maxCount = Math.max(...sortedMonths.map(([, c]) => c));
          for (const [month, count] of sortedMonths) {
            const barLen = Math.round((count / maxCount) * 25);
            analysis += `${month} | ${'\u2588'.repeat(barLen)} ${count}\n`;
          }
        }
      }
    }
  }

  analysis += `\n### Suggested Actions\n${colStats.nullCount > 0 ? '- Handle ' + colStats.nullCount + ' missing values\n' : ''}${colStats.type === 'string' ? '- Consider trimming whitespace and standardizing case\n' : ''}${colStats.type === 'number' ? '- Check for outliers and consider normalization\n' : ''}- Ask me for formulas using this column\n`;

  return analysis;
}

function getRankingResponse(msg: string, stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  if (numCols.length === 0) return 'No numeric columns found for ranking. Your data only has text/date columns.';

  // Determine which column to rank by
  let rankCol = numCols[0].name;
  for (const nc of numCols) {
    if (msg.includes(nc.name.toLowerCase())) { rankCol = nc.name; break; }
  }

  // Determine N (default 10)
  const nMatch = msg.match(/(?:top|bottom)\s+(\d+)/i);
  const n = nMatch ? parseInt(nMatch[1], 10) : 10;
  const isBottom = /bottom|lowest|smallest|least|worst/i.test(msg);

  const nums = getNumericValues(rankCol, data);
  if (nums.length === 0) return `No valid numeric values found in \`${rankCol}\`.`;

  // Find text column for labels
  const textCol = stats.columns.find(c => c.type === 'string')?.name || headers[0];

  // Get indices sorted by rank column
  const indexed = data.map((row, i) => ({ row, i, val: Number(row[rankCol]) || 0 })).filter(x => !isNaN(x.val));
  indexed.sort((a, b) => isBottom ? a.val - b.val : b.val - a.val);
  const top = indexed.slice(0, n);

  let response = `## Ranking: Top ${n} by \`${rankCol}\` (${isBottom ? 'Ascending' : 'Descending'})

| Rank | ${textCol} | ${rankCol} |
|------|----------|--------|\n`;
  for (let i = 0; i < top.length; i++) {
    response += `| ${i + 1} | ${String(top[i].row[textCol] ?? '').substring(0, 40)} | ${formatNum(top[i].val)} |\n`;
  }

  // Quick stats
  const allVals = indexed.map(x => x.val);
  response += `\n### Quick Stats\n- **Total entries ranked:** ${indexed.length}\n- **${rankCol} range:** ${formatNum(Math.min(...allVals))} to ${formatNum(Math.max(...allVals))}\n- **Average:** ${formatNum(mean(allVals))}\n- **Median:** ${formatNum(median(allVals))}\n`;

  return response;
}

function getAggregationResponse(msg: string, stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  if (numCols.length === 0) return 'No numeric columns found for aggregation.';

  let targetCol = numCols[0].name;
  for (const nc of numCols) {
    if (msg.includes(nc.name.toLowerCase())) { targetCol = nc.name; break; }
  }

  const nums = getNumericValues(targetCol, data);
  if (nums.length === 0) return `No valid numeric values in \`${targetCol}\`.`;

  const sorted = [...nums].sort((a, b) => a - b);
  const isMedian = /median/i.test(msg);

  // Check if user wants group-by
  const textCol = stats.columns.find(c => c.type === 'string')?.name;
  let groupBySection = '';
  if (textCol && /group|by|per|each|breakdown|category|department/i.test(msg)) {
    const groups = new Map<string, number[]>();
    for (const row of data) {
      const key = String(row[textCol] ?? 'N/A');
      const val = Number(row[targetCol]);
      if (!isNaN(val)) {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(val);
      }
    }
    const groupEntries = [...groups.entries()].sort((a, b) => mean(b[1]) - mean(a[1]));
    groupBySection = `\n### Grouped ${isMedian ? 'Median' : 'Average'} by \`${textCol}\`\n\n| ${textCol} | Count | ${isMedian ? 'Median' : 'Average'} ${targetCol} | Sum | Min | Max |\n|----------|-------|---------|-----|-----|-----|\n`;
    for (const [group, vals] of groupEntries.slice(0, 15)) {
      groupBySection += `| ${group} | ${vals.length} | ${formatNum(isMedian ? median(vals) : mean(vals))} | ${formatNum(vals.reduce((a, b) => a + b, 0))} | ${formatNum(Math.min(...vals))} | ${formatNum(Math.max(...vals))} |\n`;
    }
  }

  return `## ${isMedian ? 'Median' : 'Average'} Analysis: \`${targetCol}\`

| Statistic | Value |
|-----------|-------|
| **${isMedian ? 'Median' : 'Mean'}** | ${formatNum(isMedian ? median(nums) : mean(nums))} |
| **Std Dev** | ${formatNum(stddev(nums))} |
| **Min** | ${formatNum(sorted[0])} |
| **Max** | ${formatNum(sorted[sorted.length - 1])} |
| **Q1** | ${formatNum(percentile(nums, 25))} |
| **Q3** | ${formatNum(percentile(nums, 75))} |
| **Sum** | ${formatNum(nums.reduce((a, b) => a + b, 0))} |
| **Count** | ${nums.length} |
${groupBySection}
Ask me to group by a specific column or show the distribution!`;
}

function getDistributionResponse(msg: string, stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  // Find target column
  let targetCol = headers.find(h => msg.includes(h.toLowerCase())) || stats.columns.find(c => c.type === 'string')?.name || headers[0];
  const colInfo = stats.columns.find(c => c.name === targetCol);

  if (!colInfo) return `Column not found. Available: ${headers.join(', ')}`;

  if (colInfo.type === 'string') {
    const textVals = getTextValues(targetCol, data);
    const topValues = mode(textVals);
    let response = `## Distribution: \`${targetCol}\`\n\nTotal unique values: **${colInfo.unique}** out of **${textVals.length}** filled cells.\n\n### Frequency Table (Top 15)\n\n| Value | Count | % | Bar |\n|-------|-------|---|-----|\n`;
    for (let i = 0; i < Math.min(15, topValues.length); i++) {
      const pct = ((topValues[i].count / textVals.length) * 100).toFixed(1);
      const barLen = Math.round((topValues[i].count / topValues[0].count) * 25);
      response += `| ${topValues[i].value} | ${topValues[i].count} | ${pct}% | ${'\u2588'.repeat(barLen)} |\n`;
    }
    const otherCount = textVals.length - topValues.slice(0, 15).reduce((s, t) => s + t.count, 0);
    if (otherCount > 0) {
      response += `| *(other values)* | ${otherCount} | ${((otherCount / textVals.length) * 100).toFixed(1)}% | |\n`;
    }
    return response;
  }

  if (colInfo.type === 'number') {
    const nums = getNumericValues(targetCol, data);
    const sorted = [...nums].sort((a, b) => a - b);
    const bucketCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(nums.length))));
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const bucketSize = (max - min) / bucketCount || 1;

    let response = `## Distribution: \`${targetCol}\` (Numeric)\n\n| Range | Count | % | Histogram |\n|-------|-------|---|----------|\n`;
    for (let i = 0; i < bucketCount; i++) {
      const lo = min + i * bucketSize;
      const hi = lo + bucketSize;
      const count = nums.filter(n => i === bucketCount - 1 ? n >= lo && n <= hi : n >= lo && n < hi).length;
      const pct = ((count / nums.length) * 100).toFixed(1);
      const barLen = Math.round((count / nums.length) * 30);
      response += `| ${formatNum(lo)} - ${formatNum(hi)} | ${count} | ${pct}% | ${'\u2588'.repeat(barLen)} |\n`;
    }
    return response;
  }

  return `Distribution analysis is best for text or numeric columns. \`${targetCol}\` is type \`${colInfo.type}\`. Try asking about a specific text or numeric column.`;
}

function getCorrelationResponse(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  if (numCols.length < 2) return 'Correlation analysis requires at least 2 numeric columns. You have: ' + numCols.map(c => '`' + c.name + '`').join(', ') || 'none';

  let response = `## Correlation Matrix\n\nComputing Pearson correlations between numeric columns:\n\n| | ${numCols.map(c => '`' + c.name.substring(0, 10) + '`').join(' | ')} |\n|${'|---'.repeat(numCols.length + 1)}|\n`;

  const correlations: { c1: string; c2: string; r: number }[] = [];
  for (const c1 of numCols) {
    const v1 = getNumericValues(c1.name, data);
    let row = `| \`${c1.name.substring(0, 10)}\` |`;
    for (const c2 of numCols) {
      if (c1.name === c2.name) {
        row += ' **1.000** |';
      } else {
        const v2 = getNumericValues(c2.name, data);
        const r = corrCol(v1, v2);
        const strength = Math.abs(r) > 0.7 ? '**' : Math.abs(r) > 0.4 ? '*' : '';
        row += ` ${strength}${r.toFixed(3)}${strength} |`;
        correlations.push({ c1: c1.name, c2: c2.name, r });
      }
    }
    response += row + '\n';
  }

  // Highlight strongest correlations
  const uniqueCorrs = correlations.filter(c => c.c1 < c.c2).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  if (uniqueCorrs.length > 0) {
    response += `\n### Strongest Correlations\n| Pair | Correlation | Strength |\n|------|-------------|----------|\n`;
    for (const c of uniqueCorrs.slice(0, 5)) {
      const absR = Math.abs(c.r);
      const strength = absR > 0.8 ? 'Very Strong' : absR > 0.6 ? 'Strong' : absR > 0.4 ? 'Moderate' : 'Weak';
      const dir = c.r > 0 ? 'Positive' : 'Negative';
      const icon = absR > 0.6 ? (c.r > 0 ? '\u2191' : '\u2193') : '\u2194';
      response += `| \`${c.c1}\` vs \`${c.c2}\` | ${icon} ${c.r.toFixed(3)} | ${strength} ${dir} |\n`;
    }
  }

  response += `\n**Legend:** Normal = weak, *moderate* (0.4-0.7), **strong** (>0.7). \u2191 = positive, \u2193 = negative, \u2194 = neutral\n`;
  return response;
}

function getSearchResponse(message: string, stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  // Try to find matching rows
  const lower = message.toLowerCase();
  const searchTerms = lower.replace(/(?:find|search|filter|show|which|where|what|rows?|values?|list|contain|has|with|having|equals?|like|match)/g, '').trim().split(/\s+(?:and|or|but)\s+/);
  const usefulTerms = searchTerms.filter(t => t.length > 1 && !['the','a','an','in','of','to','for','is','are','that','this','my','me','all','data','from'].includes(t));

  if (usefulTerms.length === 0) {
    return `Please be more specific. For example:\n- "Find rows where [column] contains [value]"\n- "Show all [column] = [value]"\n- "List rows with [column] > [number]"\n\nYour columns: ${headers.map(h => '`' + h + '`').join(', ')}`;
  }

  // Search across all columns
  const matches: { row: Record<string, unknown>; matchFields: string[] }[] = [];
  for (const row of data) {
    const matchFields: string[] = [];
    for (const term of usefulTerms) {
      for (const h of headers) {
        if (String(row[h] ?? '').toLowerCase().includes(term)) {
          matchFields.push(h);
        }
      }
    }
    if (matchFields.length > 0) {
      matches.push({ row, matchFields: [...new Set(matchFields)] });
    }
  }

  if (matches.length === 0) {
    return `No rows found matching: ${usefulTerms.map(t => '`' + t + '`').join(', ')}\n\nTry different search terms. Your columns: ${headers.map(h => '`' + h + '`').join(', ')}`;
  }

  const displayCount = Math.min(matches.length, 15);
  let response = `## Search Results\n\nFound **${matches.length}** matching rows for: ${usefulTerms.map(t => '`' + t + '`').join(', ')}\n\n${matches.length > displayCount ? 'Showing first ' + displayCount + ':\n' : ''}| # | ${headers.join(' | ')} | Matched Fields |\n|---|${headers.map(() => '---').join('|')}|----------------|\n`;

  for (let i = 0; i < displayCount; i++) {
    const vals = headers.map(h => {
      const v = String(matches[i].row[h] ?? '');
      return v.length > 25 ? v.substring(0, 22) + '...' : v;
    });
    response += `| ${i + 1} | ${vals.join(' | ')} | ${matches[i].matchFields.join(', ')} |\n`;
  }

  if (matches.length > displayCount) {
    response += `\n...and ${matches.length - displayCount} more rows`;
  }

  return response;
}

function getRealOutlierResponse(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  if (numCols.length === 0) return 'No numeric columns for outlier detection. Try uploading data with numeric fields.';

  let response = `## Outlier Detection Report\n\nUsing the **IQR Method** (values below Q1-1.5*IQR or above Q3+1.5*IQR):\n\n`;
  let totalOutliers = 0;

  for (const col of numCols.slice(0, 6)) {
    const nums = getNumericValues(col.name, data);
    if (nums.length < 4) continue;
    const q1 = percentile(nums, 25);
    const q3 = percentile(nums, 75);
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    const outliers = nums.filter(n => n < lower || n > upper);
    totalOutliers += outliers.length;

    const severity = outliers.length === 0 ? '\u2705 None' : outliers.length < 5 ? '\u26a0\ufe0f ' + outliers.length + ' mild' : '\u274c ' + outliers.length + ' significant';
    response += `### \`${col.name}\`\n| Stat | Value |\n|------|-------|
| Q1 | ${formatNum(q1)} |\n| Q3 | ${formatNum(q3)} |\n| IQR | ${formatNum(iqr)} |\n| Lower Bound | ${formatNum(lower)} |\n| Upper Bound | ${formatNum(upper)} |\n| **Outliers** | **${severity}** |\n`;

    if (outliers.length > 0) {
      const sorted = [...outliers].sort((a, b) => a - b);
      response += `Outlier values: ${sorted.slice(0, 8).map(v => `**${formatNum(v)}**`).join(', ')}${sorted.length > 8 ? ` +${sorted.length - 8} more` : ''}\n\n`;
    }
  }

  response += `\n### Summary\n- **Total outliers found:** ${totalOutliers}\n- **Columns analyzed:** ${Math.min(numCols.length, 6)}\n- **Method:** IQR (Interquartile Range)\n\nTo remove outliers, use the Cleaning Hub or ask me to flag/remove them.`;
  return response;
}

function getRealPivotResponse(stats: StatsInfo, headers: string[], data: Record<string, unknown>[]): string {
  const textCol = stats.columns.find(c => c.type === 'string')?.name;
  const numCol = stats.columns.find(c => c.type === 'number')?.name;

  if (!textCol || !numCol) return 'Pivot table needs at least 1 text column and 1 numeric column.\n\nText columns: ' + stats.columns.filter(c => c.type === 'string').map(c => '`' + c.name + '`').join(', ') + '\nNumeric columns: ' + stats.columns.filter(c => c.type === 'number').map(c => '`' + c.name + '`').join(', ');

  // Build pivot: group by textCol, aggregate numCol
  const groups = new Map<string, { sum: number; count: number; min: number; max: number; values: number[] }>();
  for (const row of data) {
    const key = String(row[textCol] ?? 'N/A');
    const val = Number(row[numCol]);
    if (isNaN(val)) continue;
    if (!groups.has(key)) groups.set(key, { sum: 0, count: 0, min: Infinity, max: -Infinity, values: [] });
    const g = groups.get(key)!;
    g.sum += val;
    g.count++;
    g.min = Math.min(g.min, val);
    g.max = Math.max(g.max, val);
    g.values.push(val);
  }

  const sortedGroups = [...groups.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const aggHeaders = [textCol, 'Count', `Sum ${numCol}`, `Avg ${numCol}`, `Min ${numCol}`, `Max ${numCol}`];

  let response = `## Pivot Table: \`${numCol}\` by \`${textCol}\`\n\n| ${aggHeaders.join(' | ')} |\n|${aggHeaders.map(() => '---').join('|')}|\n`;
  for (const [group, g] of sortedGroups.slice(0, 20)) {
    response += `| ${group} | ${g.count} | ${formatNum(g.sum)} | ${formatNum(mean(g.values))} | ${formatNum(g.min)} | ${formatNum(g.max)} |\n`;
  }

  if (sortedGroups.length > 20) response += `\n...and ${sortedGroups.length - 20} more groups\n`;

  // Grand total
  const allValues = data.map(r => Number(r[numCol])).filter(n => !isNaN(n));
  response += `\n### Grand Total\n| Stat | Value |\n|------|-------|\n| **Rows** | ${sortedGroups.length} groups |\n| **Total Sum** | ${formatNum(allValues.reduce((a, b) => a + b, 0))} |\n| **Overall Avg** | ${formatNum(mean(allValues))} |\n`;

  return response;
}

function getDefaultResponseWithData(stats: StatsInfo, headers: string[], data: Record<string, unknown>[] | null): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  const textCols = stats.columns.filter(c => c.type === 'string');

  let dataPreview = '';
  if (data && data.length > 0) {
    const sampleRows = data.slice(0, 3);
    dataPreview = '\n### Data Preview (first 3 rows)\n| ' + headers.join(' | ') + ' |\n|' + headers.map(() => '---').join('|') + '|\n';
    for (const row of sampleRows) {
      dataPreview += '| ' + headers.map(h => {
        const v = String(row[h] ?? '');
        return v.length > 20 ? v.substring(0, 17) + '...' : v;
      }).join(' | ') + '|\n';
    }
  }

  return `I'm analyzing your **${stats.totalRows}-row, ${stats.totalCols}-column** dataset with real data access.

### What I Can Do For You Right Now

**Deep Analysis (uses your actual data):**
- "Summarize my data" — Full statistical overview with histograms
- "Analyze [column name]" — Deep dive with real mean, median, outliers
- "Show top 10 by [column]" — Ranked results
- "Distribution of [column]" — Frequency tables & histograms
- "Find correlations" — Cross-column correlation matrix
- "Find patterns" — Real statistical analysis
- "Detect anomalies" — IQR-based outlier detection with actual values
- "Show me rows where [column] = [value]" — Real search
- "Average [column] grouped by [column]" — Aggregation
- "Create pivot summary" — Real pivot table

**Data Operations:**
- "Clean the data" — Personalized cleanup plan
- "Find duplicates" — Analyze & remove
- "Generate a VLOOKUP formula" — Custom formulas for your columns

**Create New Data:**
- "Create an employee spreadsheet with 50 rows" — Generate & download Excel
- "Generate a sales report table" — Build from scratch

### Your Columns
${stats.columns.map(c => '- `' + c.name + '` (' + c.type + ')').join('\n')}
${dataPreview}
Ask me anything about your data!`;
}

// ===== LEGACY RESPONSE GENERATORS (for no-data scenarios) =====

function getWelcomeResponse(): string {
  return `# Welcome to Excel Copilot

I'm your **AI-powered Excel assistant** with deep data analysis capabilities.

## What I Can Do

### Create Excel Files from Scratch
Tell me what you need and I'll generate a complete spreadsheet:
- "Create an employee spreadsheet with 50 rows"
- "Generate a sales report table with 30 entries"
- "Make a budget tracker for 12 months"

### With Uploaded Data (Real Analysis)
- **Summarize** with real statistics, histograms, and correlations
- **Analyze columns** with mean, median, outliers, and distributions
- **Rank and filter** your actual data
- **Find patterns** and correlations between columns
- **Detect anomalies** using statistical methods
- **Generate pivot tables** from your data
- **Search** for specific values across all columns

### Formula Help (no file needed)
- Ask about any Excel function
- Get custom formulas for your data

**Upload a spreadsheet** or ask me to **create one** for you!`;
}

function getHelpResponse(stats: StatsInfo | null, headers: string[]): string {
  if (!stats) {
    return `# What I Can Do

## Create Excel Files
- "Create an employee spreadsheet with 50 rows"
- "Generate a sales report table"
- "Make a budget tracker"

## Formula Help (no file needed)
- "How does XLOOKUP work?"
- "Generate a SUMIF formula"
- "Explain pivot tables"

## With Uploaded Data (Real AI Analysis)
- **Real Summarize** — Statistical overview with actual values, histograms
- **Column Analysis** — Mean, median, outliers, distributions, text analysis
- **Ranking** — "Show top 10 by [column]" with real data
- **Distribution** — Frequency tables with visual bars
- **Correlation Matrix** — Cross-column Pearson correlations
- **Search** — "Find rows where [column] contains [value]"
- **Aggregation** — "Average [col] grouped by [col]"
- **Outlier Detection** — IQR method with actual outlier values
- **Pivot Tables** — Real aggregated pivot tables
- **Data Creation** — Generate new Excel files
- **Cleanup** — Trim, deduplicate, standardize, fix dates

**Try:** "Create a sales spreadsheet" or upload a file for deep analysis!`;
  }
  return `# Available Actions for Your Data

You have **${stats.totalRows} rows** and **${stats.totalCols} columns** loaded. I have access to your **actual data** for real analysis.

## Real Data Analysis
| Command | What It Does |
|---------|--------------|
| "Summarize my data" | Full statistical overview with real numbers |
| "Analyze [column]" | Deep dive: mean, median, outliers, distribution |
| "Show top 10 by [column]" | Ranked results from your data |
| "Distribution of [column]" | Frequency table with histogram |
| "Find correlations" | Pearson correlation matrix |
| "Average [col] grouped by [col]" | Grouped aggregation |
| "Find rows where..." | Search your actual data |
| "Detect anomalies" | IQR outlier detection with real values |
| "Create pivot summary" | Real pivot table |

## Data Creation
| Command | What It Does |
|---------|--------------|
| "Create employee spreadsheet" | Generate & download new Excel |
| "Generate sales data" | Build from scratch |

## Cleanup & Formulas
| Command | What It Does |
|---------|--------------|
| "Clean the data" | Personalized cleanup plan |
| "Generate VLOOKUP" | Custom formula for your columns |

**Your columns:** ${headers.map(h => '`' + h + '`').join(', ')}`;
}

function getNoDataResponse(msg: string): string {
  // Excel creation intent
  const createIntent = detectCreateIntent(msg);
  if (createIntent) {
    const generated = generateExcelFromPrompt(msg);
    if (generated) {
      const previewRows = generated.data.slice(0, 3);
      const tableRows = previewRows.map(row => '| ' + generated.headers.map(h => String(row[h] ?? '')).join(' | ') + ' |').join('\n');
      const headerRow = '| ' + generated.headers.join(' | ') + ' |';
      const sepRow = '| ' + generated.headers.map(() => '---').join(' | ') + ' |';

      return `## Generated Excel: ${generated.sheetName}\n\nI created a spreadsheet with **${generated.data.length} rows** and **${generated.headers.length} columns**.\n\n### Preview\n${headerRow}\n${sepRow}\n${tableRows}\n\nClick **Download** below to get the file!`;
    }
  }

  // VLOOKUP / XLOOKUP / INDEX MATCH
  if (msg.includes('vlookup') || msg.includes('xlookup') || msg.includes('lookup') || msg.includes('index match')) {
    return `## Lookup Formulas\n\n### XLOOKUP (Recommended — Excel 365+)\n\n\`\`\`excel\n=XLOOKUP(lookup_value, lookup_array, return_array, "Not Found")\n\n// Example: Find an employee's department\n=XLOOKUP(F2, A:A, C:C, "Not Found")\n\`\`\`\n\n### VLOOKUP (Classic)\n\n\`\`\`excel\n=VLOOKUP(lookup_value, table_array, col_index_num, FALSE)\n\n// Example: Look up price by product ID\n=VLOOKUP(E2, A:D, 4, FALSE)\n\`\`\`\n\n### INDEX/MATCH (Most Flexible)\n\n\`\`\`excel\n=INDEX(return_range, MATCH(lookup_value, lookup_range, 0))\n\`\`\`\n\n### Key Differences\n| Feature | XLOOKUP | VLOOKUP | INDEX/MATCH |\n|---------|---------|---------|-------------|\n| Search direction | Left/Right | Right only | Left/Right |\n| Default match | Exact | Approximate | Exact |\n| Multiple criteria | Yes | No | Yes |\n
**Upload your data and I'll generate formulas using your actual column names!**`;
  }

  // IF / Conditional
  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('if function') || msg.includes('ifs')) {
    return `## Conditional Formulas\n\n\`\`\`excel\n=IF(A2>100, "High", IF(A2>50, "Medium", "Low"))  // Nested IF\n=IFS(A2>100, "High", A2>50, "Medium", TRUE, "Low")  // IFS (365+)\n=IFERROR(VLOOKUP(A2, Sheet2!A:B, 2, FALSE), "Not Found")\n=SWITCH(A2, "Pending", "Awaiting", "Done", "Completed", "Other")\n\`\`\``;
  }

  // SUMIF / COUNTIF / AVERAGEIF
  if (msg.includes('sumif') || msg.includes('countif') || msg.includes('averageif')) {
    return `## Conditional Aggregation\n\n\`\`\`excel\n=SUMIF(range, criteria, [sum_range])\n=SUMIFS(D:D, A:A, ">100", B:B, "Sales")\n=COUNTIF(A:A, ">0")\n=COUNTIFS(A:A, "Sales", B:B, ">1000")\n=AVERAGEIF(A:A, ">0")\n=MAXIFS(D:D, B:B, "Sales")\n\`\`\``;
  }

  // Text
  if (msg.includes('text') || msg.includes('split') || msg.includes('extract') || msg.includes('trim') || msg.includes('upper') || msg.includes('lower') || msg.includes('proper')) {
    return `## Text Formulas\n\n\`\`\`excel\n=LEFT(A2, 5)              // First 5 chars\n=RIGHT(A2, 4)             // Last 4 chars\n=MID(A2, 3, 5)            // 5 chars from pos 3\n=TEXTSPLIT(A2, " ")        // Split by space (365+)\n=TEXTBEFORE(A2, "@")       // Before delimiter\n=TEXTAFTER(A2, "@")        // After delimiter\n=TRIM(CLEAN(A2))           // Clean + trim\n=PROPER(A2)                // Title Case\n=UPPER(A2) / =LOWER(A2)   // Case conversion\n\`\`\``;
  }

  // Pivot
  if (msg.includes('pivot')) {
    return `## Pivot Table Guide\n\n1. Select data > **Insert > PivotTable**\n2. Drag fields to Rows/Columns/Values/Filters\n3. Right-click values to change Sum/Count/Average\n\n**Tip:** Use **Slicers** for interactive filtering.`;
  }

  // Duplicates
  if (msg.includes('duplicate') || msg.includes('dedup')) {
    return `## Removing Duplicates\n\n\`\`\`excel\n=UNIQUE(A2:C100)  // Excel 365+\n=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")\n\`\`\`\n\nOr: Data > Remove Duplicates`;
  }

  // Default smart response
  return getSmartDefaultNoData(msg);
}

function getSmartDefaultNoData(msg: string): string {
  if (/(?:thank|thanks|great|awesome|perfect)/i.test(msg)) {
    return 'You\'re welcome! Ask me to create an Excel file or upload data for deep analysis.';
  }
  if (/(?:error|bug|not working|wrong|issue)/i.test(msg)) {
    return `## Common Excel Errors\n| Error | Fix |\n|-------|-----|\n| #VALUE! | Check data types |\n| #REF! | Fix deleted references |\n| #N/A | Check lookup ranges |\n| #DIV/0! | Use IFERROR wrapper |\n\`\`\`excel\n=IFERROR(your_formula, "Error")\n\`\`\``;
  }

  return `I can help with:

### Create Excel Files
- "Create an employee spreadsheet with 30 rows"
- "Generate a sales report table"
- "Make a budget tracker for 12 months"

### Formula Help
- "How does XLOOKUP work?"
- "Explain SUMIF"
- "Pivot table tutorial"

### With Uploaded Data
- Real statistical analysis
- Column deep dives
- Correlation & pattern detection
- Outlier detection

**Try creating a spreadsheet or uploading a file!**`;
}

// ===== WITH-DATA FORMULA / CLEANUP / DATE / TEXT RESPONSES =====
// (These keep the original logic but remain for data-loaded scenarios)

function getCOPILOTResponse(stats: StatsInfo, headers: string[]): string {
  const col = headers[0] || 'A';
  return `## COPILOT() Function\n\n\`\`\`excel\n=COPILOT("Extract company name", ${col}2)\n=COPILOT("Categorize by size", ${col}2:${col}100)\n\`\`\`\n\n**Available columns:** ${headers.map(h => '`' + h + '`').join(', ')}\n\nYour data has ${stats.totalRows} rows ready for analysis.`;
}

function getFormulaResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const realCols = headers.filter(h => !h.startsWith('Column_'));
  const col = realCols[0] || headers[0] || 'A';
  const col2 = realCols[1] || headers[1] || 'B';
  const numCol = stats.columns.find(c => c.type === 'number')?.name || col2;
  const textCol = stats.columns.find(c => c.type === 'string')?.name || col;

  if (msg.includes('lookup') || msg.includes('vlookup') || msg.includes('xlookup')) {
    return `## Lookup Formula — Your Data\n\n\`\`\`excel\n// XLOOKUP (Recommended)
=XLOOKUP(F2, ${col}:${col}, ${col2}:${col2}, "Not Found")\n\n// VLOOKUP (Classic)
=VLOOKUP(F2, ${col}:${col2}, 2, FALSE)\n\n// INDEX/MATCH\n=INDEX(${col2}:${col2}, MATCH(F2, ${col}:${col}, 0))\n\`\`\`\n\n**Columns:** ${headers.map(h => '`' + h + '`').join(', ')}`;
  }

  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('categoriz') || msg.includes('classify')) {
    return `## Conditional Formula — Your Data\n\n\`\`\`excel\n=IF(${numCol}2>100, "High", IF(${numCol}2>50, "Medium", "Low"))\n=IFS(${numCol}2>100, "High", ${numCol}2>50, "Medium", TRUE, "Low")\n=SWITCH(${textCol}2, "Category1", "Group A", "Other")\n\`\`\`\n\n**Numeric:** \`${numCol}\` | **Text:** \`${textCol}\``;
  }

  if (msg.includes('sumif') || msg.includes('sum') || msg.includes('total') || msg.includes('countif') || msg.includes('averageif')) {
    return `## Aggregation — Your Data\n\n\`\`\`excel\n=SUMIFS(${numCol}:${numCol}, ${textCol}:${textCol}, "criteria")\n=COUNTIF(${textCol}:${textCol}, "criteria")\n=AVERAGEIF(${textCol}:${textCol}, ">0", ${numCol}:${numCol})\n=SUM(${numCol}:${numCol})  // Grand total\n=AVERAGE(${numCol}:${numCol})  // Overall average\n=MAX(${numCol}:${numCol})  // Max\n=MIN(${numCol}:${numCol})  // Min\n\`\`\`\n\n**Columns:** ${headers.join(', ')}`;
  }

  return `## Formula Helper\n\nI can generate custom formulas for your ${stats.totalRows}-row dataset.\n\n### Columns\n| Column | Type | Unique |\n|--------|------|--------|\n${stats.columns.map(c => '| `' + c.name + '` | ' + c.type + ' | ' + c.unique + ' |').join('\n')}`;
}

function getCleanupResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const colsWithNulls = stats.columns.filter(c => c.nullCount > 0);
  const textCols = stats.columns.filter(c => c.type === 'string');
  const nullInfo = colsWithNulls.length > 0 ? '\n**Columns with missing values:** ' + colsWithNulls.map(c => '`' + c.name + '` (' + c.nullCount + ' nulls)').join(', ') : '\n**No missing values detected.**';

  return `## Data Cleanup Recommendations\n\nBased on your ${stats.totalRows} rows:\n\n### Text Standardization${textCols.length > 0 ? '\nColumns: ' + textCols.slice(0, 5).map(c => '`' + c.name + '`').join(', ') : ''}\n\n\`\`\`excel\n=TRIM(A2)           // Remove extra whitespace\n=PROPER(A2)          // Title Case\n=CLEAN(A2)           // Remove non-printable characters\n\`\`\`\n\n### Missing Values${nullInfo}\n\n- Remove rows with nulls (when missing <5%)\n- Fill forward last valid value\n- Statistical fill (mean/median for numeric)\n${textCols.length > 0 ? '\nAsk me to apply any of these with one click!' : ''}`;
}

function getDuplicateResponse(stats: StatsInfo, headers: string[]): string {
  if (stats.duplicateRows === 0) {
    return `## No Duplicates Found\n\nAll **${stats.totalRows}** rows are unique.\n\n\`\`\`excel\n=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")\n\`\`\``;
  }
  return `## Duplicate Analysis\n\n**${stats.duplicateRows} duplicates** out of ${stats.totalRows} rows (${((stats.duplicateRows / stats.totalRows) * 100).toFixed(1)}%).\n\nAsk me to remove them with one click!`;
}

function getAnomalyResponse(stats: StatsInfo, headers: string[]): string {
  const issues: string[] = [];
  if (stats.duplicateRows > 0) issues.push(`**${stats.duplicateRows} duplicate rows**`);
  if (stats.missingCells > 0) issues.push(`**${stats.missingCells} missing cells** (${((stats.missingCells / stats.totalCells) * 100).toFixed(1)}%)`);
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(`**${mixedCols.length} mixed-type columns**`);

  return `## Anomaly Report\n\n${issues.length > 0 ? issues.map(i => '- ' + i).join('\n') : '- No critical issues detected'}\n\nUpload triggers real IQR-based outlier detection.\n\n### Formulas\n\n\`\`\`excel\n=IF(ABS(A2-AVERAGE(A:A))>2*STDEV(A:A), "OUTLIER", "OK")\n\`\`\``;
}

function getDateResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const dateCols = stats.columns.filter(c => c.type === 'date');
  return `## Date Handling\n\nDate columns: ${dateCols.length > 0 ? dateCols.map(c => '`' + c.name + '`').join(', ') : 'none detected'}\n\n\`\`\`excel\n=TEXT(A2, "YYYY-MM-DD")   // Standard format\n=B2-A2                   // Days between\n=EDATE(A2, 3)            // +3 months\n=NETWORKDAYS(A2, B2)      // Business days\n\`\`\``;
}

function getTextResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  return `## Text Manipulation\n\nText columns: ${textCols.length > 0 ? textCols.map(c => '`' + c.name + '`').join(', ') : headers.slice(0, 3).map(h => '`' + h + '`').join(', ')}\n\n\`\`\`excel\n=TRIM(CLEAN(A2))\n=PROPER(A2)\n=TEXTSPLIT(A2, " ")\n=TEXTBEFORE(A2, "@")\n=TEXTAFTER(A2, "@")\n\`\`\``;
}

function getPivotResponse(stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  const numCols = stats.columns.filter(c => c.type === 'number');
  return `## Pivot Recommendations\n\n${textCols.length > 0 ? '**Rows:** ' + textCols.slice(0, 2).map(c => '`' + c.name + '`').join(', ') : 'Select a text column for rows'}\n${numCols.length > 0 ? '**Values:** ' + numCols.slice(0, 3).map(c => '`' + c.name + '` (Sum/Avg)').join(', ') : 'Select a numeric column for values'}\n\nAsk me to generate a real pivot table from your data!`;
}

function getChartResponse(stats: StatsInfo, headers: string[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  const dateCols = stats.columns.filter(c => c.type === 'date');
  const textCols = stats.columns.filter(c => c.type === 'string');

  let recs = '';
  if (dateCols.length > 0 && numCols.length > 0) recs += `- **Line Chart**: ${dateCols[0].name} vs ${numCols[0].name}\n`;
  if (textCols.length > 0 && numCols.length > 0) recs += `- **Bar Chart**: ${textCols[0].name} vs ${numCols[0].name}\n`;
  if (numCols.length >= 2) recs += `- **Scatter Plot**: ${numCols[0].name} vs ${numCols[1].name}\n`;
  if (textCols.length > 0) recs += `- **Pie Chart**: ${textCols[0].name} value counts\n`;

  return `## Chart Recommendations\n\n${recs}\n**Columns:** ${headers.join(', ')}`;
}

function getColumnResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const mentionedCol = headers.find(h => msg.includes(h.toLowerCase()));
  if (mentionedCol) {
    const colStats = stats.columns.find(c => c.name === mentionedCol);
    if (colStats) {
      return `## Column: \`${mentionedCol}\`\n\n| Property | Value |\n|----------|-------|\n| **Type** | ${colStats.type} |\n| **Filled** | ${colStats.nonNull}/${stats.totalRows} |\n| **Missing** | ${colStats.nullCount} |\n| **Unique** | ${colStats.unique} |\n\n**Tip:** Upload data and ask "Analyze ${mentionedCol}" for deep statistical analysis with real values!`;
    }
  }
  return `## Columns\n\n${stats.columns.map(c => '- `' + c.name + '` (' + c.type + ')').join('\n')}\n\nAsk about a specific column for deep analysis.`;
}

function getScenarioResponse(stats: StatsInfo, headers: string[]): string {
  const numCol = stats.columns.find(c => c.type === 'number')?.name || headers[0];
  return `## Scenario Analysis\n\n\`\`\`excel\n=${numCol}2 * 1.10    // +10% growth\n=${numCol}2 * 0.95    // -5% decline\n=FORECAST(next, known_ys, known_xs)\n\`\`\`\n\n| Scenario | Formula |\n|----------|---------|\n| Best Case | =${numCol}*1.20 |\n| Expected | =${numCol}*1.08 |\n| Worst Case | =${numCol}*0.90 |`;
}

function getCompareResponse(stats: StatsInfo, headers: string[]): string {
  if (headers.length < 2) return 'Need at least 2 columns to compare.';
  const col1 = headers[0];
  const col2 = headers[1];
  return `## Compare: \`${col1}\` vs \`${col2}\`\n\n\`\`\`excel\n=CORREL(${col1}:${col1}, ${col2}:${col2})  // Correlation\n=IF(${col1}2<>${col2}2, "DIFFERENT", "SAME")\n\`\`\`\n\n**Tip:** Ask "Find correlations" for a full correlation matrix!`;
}
