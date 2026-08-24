import { NextRequest, NextResponse } from 'next/server';

type ColumnInfo = {
  name: string;
  type: string;
  nonNull: number;
  nullCount: number;
  unique: number;
};

type StatsInfo = {
  totalRows: number;
  totalCols: number;
  totalCells: number;
  missingCells: number;
  duplicateRows: number;
  columns: ColumnInfo[];
};

export async function POST(request: NextRequest) {
  try {
    const { message, stats, headers } = (await request.json()) as {
      message: string;
      stats: StatsInfo | null;
      headers: string[];
    };

    const response = generateCopilotResponse(message, stats, headers);
    return NextResponse.json({ response });
  } catch (error) {
    console.error('Copilot error:', error);
    return NextResponse.json(
      { error: 'Failed to generate response' },
      { status: 500 }
    );
  }
}

function generateCopilotResponse(message: string, stats: StatsInfo | null, headers: string[]): string {
  const lowerMsg = message.toLowerCase();

  if (!stats) {
    return getNoDataResponse(lowerMsg);
  }

  // Formula generation
  if (lowerMsg.includes('formula') || lowerMsg.includes('lookup') || lowerMsg.includes('vlookup') || lowerMsg.includes('xlookup') || lowerMsg.includes('index') || lowerMsg.includes('match') || lowerMsg.includes('if(') || lowerMsg.includes('sumif') || lowerMsg.includes('countif') || lowerMsg.includes('averageif')) {
    return getFormulaResponse(lowerMsg, stats, headers);
  }

  // Data cleanup
  if (lowerMsg.includes('clean') || lowerMsg.includes('trim') || lowerMsg.includes('whitespace') || lowerMsg.includes('remove blank') || lowerMsg.includes('remove empty') || lowerMsg.includes('standardize') || lowerMsg.includes('format')) {
    return getCleanupResponse(lowerMsg, stats, headers);
  }

  // Duplicate handling
  if (lowerMsg.includes('duplicate') || lowerMsg.includes('dedup') || lowerMsg.includes('unique')) {
    return getDuplicateResponse(stats, headers);
  }

  // Anomaly / outlier detection
  if (lowerMsg.includes('anomal') || lowerMsg.includes('outlier') || lowerMsg.includes('error') || lowerMsg.includes('invalid') || lowerMsg.includes('suspect')) {
    return getAnomalyResponse(stats, headers);
  }

  // Date handling
  if (lowerMsg.includes('date') || lowerMsg.includes('time') || lowerMsg.includes('timestamp')) {
    return getDateResponse(lowerMsg, stats, headers);
  }

  // Summary / overview
  if (lowerMsg.includes('summar') || lowerMsg.includes('overview') || lowerMsg.includes('describe') || lowerMsg.includes('what') || lowerMsg.includes('tell me about') || lowerMsg.includes('analyze')) {
    return getSummaryResponse(stats, headers);
  }

  // Text manipulation
  if (lowerMsg.includes('text') || lowerMsg.includes('split') || lowerMsg.includes('extract') || lowerMsg.includes('concat') || lowerMsg.includes('upper') || lowerMsg.includes('lower') || lowerMsg.includes('proper') || lowerMsg.includes('capitalize')) {
    return getTextResponse(lowerMsg, stats, headers);
  }

  // Default contextual response
  return getDefaultResponse(stats, headers);
}

function getNoDataResponse(msg: string): string {
  if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey')) {
    return "Hello! I'm your **Excel Copilot**. To get started, upload a spreadsheet using the upload area on the right. I can then help you with:\n\n- **Formula Generation** — VLOOKUP, XLOOKUP, INDEX/MATCH, IF conditions, and more\n- **Data Cleanup** — Trim whitespace, standardize text, handle missing values\n- **Anomaly Detection** — Find outliers, duplicates, and data quality issues\n- **Text Manipulation** — Split, extract, concatenate, and transform strings\n\nUpload a file and ask me anything about your data!";
  }
  return "I need a dataset to work with. Please **upload a spreadsheet** (.xlsx, .xls, or .csv) using the upload panel, and then I can help you clean data, generate formulas, and analyze your information.";
}

function getSummaryResponse(stats: StatsInfo, headers: string[]): string {
  const missingPct = ((stats.missingCells / stats.totalCells) * 100).toFixed(1);
  const dupPct = ((stats.duplicateRows / stats.totalRows) * 100).toFixed(1);

  let colBreakdown = '';
  for (const col of stats.columns) {
    const icon = { string: 'Aa', number: '#', date: 'D', boolean: 'T/F', mixed: '~', empty: '∅' }[col.type] || '?';
    const nullBar = '█'.repeat(Math.round((col.nullCount / stats.totalRows) * 20)) + '░'.repeat(Math.max(0, 20 - Math.round((col.nullCount / stats.totalRows) * 20)));
    colBreakdown += `| ${col.name} | ${icon} | ${col.nonNull}/${stats.totalRows} | ${col.unique} unique | ${nullBar} ${col.nullCount} null |\n`;
  }

  let quality = '🟢 Good';
  const issues: string[] = [];
  if (parseFloat(missingPct) > 10) { quality = '🟡 Fair'; issues.push(`${missingPct}% missing values`); }
  if (parseFloat(missingPct) > 25) { quality = '🔴 Poor'; }
  if (stats.duplicateRows > 0) { issues.push(`${stats.duplicateRows} duplicate rows`); }
  if (stats.columns.some(c => c.type === 'mixed')) { issues.push('Mixed-type columns detected'); }

  const issueStr = issues.length > 0 ? `**Issues Found:** ${issues.join(', ')}` : '**No critical issues detected.**';

  return `## 📊 Dataset Overview\n\n| Metric | Value |\n|--------|-------|\n| **Rows** | ${stats.totalRows.toLocaleString()} |\n| **Columns** | ${stats.totalCols} |\n| **Total Cells** | ${stats.totalCells.toLocaleString()} |\n| **Missing Cells** | ${stats.missingCells.toLocaleString()} (${missingPct}%) |\n| **Duplicate Rows** | ${stats.duplicateRows} (${dupPct}%) |\n| **Data Quality** | ${quality} |\n\n### Column Breakdown\n\n| Column | Type | Filled | Uniqueness | Null Distribution |\n|--------|------|--------|-------------|------------------|\n${colBreakdown}\n\n${issueStr}\n\nUse the **Tools** tab to apply cleanup operations, or ask me to generate specific formulas for any column.`;
}

function getFormulaResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  // Pick the best non-generic columns for formula examples
  const realCols = headers.filter(h => !h.startsWith('Column_'));
  const col = realCols[0] || headers[0] || 'A';
  const col2 = realCols[1] || headers[1] || 'B';

  if (msg.includes('lookup') || msg.includes('vlookup') || msg.includes('xlookup')) {
    return `## 🔍 Lookup Formula Generated\n\n### XLOOKUP (Recommended)\n\n\`\`\`excel\n=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])\n\n// Example with your data:\n=XLOOKUP(A2, ${col}:${col}, ${col2}:${col2}, "Not Found", 0, 1)\n\`\`\`\n\n### VLOOKUP (Legacy)\n\n\`\`\`excel\n=VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])\n\n// Example with your data:\n=VLOOKUP(A2, A:B, 2, FALSE)\n\`\`\`\n\n### INDEX/MATCH (Most Flexible)\n\n\`\`\`excel\n=INDEX(return_array, MATCH(lookup_value, lookup_array, 0))\n\n// Example with your data:\n=INDEX(${col2}:${col2}, MATCH(A2, ${col}:${col}, 0))\n\`\`\`\n\n**Tip:** XLOOKUP is available in Excel 365/2021+. Use INDEX/MATCH for maximum compatibility.`;
  }

  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('categoriz') || msg.includes('classify')) {
    return `## 🧮 Conditional Formula Generated\n\n### Nested IF\n\n\`\`\`excel\n=IF(condition1, value_if_true1, IF(condition2, value_if_true2, value_if_false))\n\n// Example — Categorize values in ${col}:\n=IF(${col}2>100, "High", IF(${col}2>50, "Medium", "Low"))\n\`\`\`\n\n### IFS (Excel 365+)
\n\`\`\`excel\n=IFS(${col}2>100, "High", ${col}2>50, "Medium", TRUE, "Low")\n\`\`\`\n\n### IFERROR Wrapper\n\n\`\`\`excel\n=IFERROR(your_formula, "Error: Check input")\n\`\`\`\n\n**Best Practice:** Wrap your formulas in IFERROR to keep dashboards clean and user-friendly.`;
  }

  if (msg.includes('sumif') || msg.includes('sum') || msg.includes('total') || msg.includes('aggregate')) {
    return `## Σ Aggregation Formulas\n\n### SUMIF / SUMIFS\n\n\`\`\`excel\n=SUMIF(range, criteria, [sum_range])\n=SUMIFS(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2])\n\n// Example with your data:\n=SUMIFS(${col2}:${col2}, ${col}:${col}, ">100")\n\`\`\`\n\n### COUNTIF / COUNTIFS\n\n\`\`\`excel\n=COUNTIF(${col}:${col}, "criteria")\n=COUNTIFS(${col}:${col}, "criteria1", ${col2}:${col2}, "criteria2")\n\`\`\`\n\n### AVERAGEIF / AVERAGEIFS\n\n\`\`\`excel\n=AVERAGEIF(${col}:${col}, ">0")\n=AVERAGEIFS(${col2}:${col2}, ${col}:${col}, ">100")\n\`\`\`\n\nAvailable columns: **${headers.join(', ')}**`;
  }

  return `## Formula Helper\n\nI can generate formulas for your dataset. Try asking me about:\n\n- **Lookups**: \"Generate an XLOOKUP formula\"\n- **Conditionals**: \"Write a nested IF formula\"\n- **Aggregations**: \"Create SUMIF/COUNTIF formulas\"\n- **Error handling**: \"Wrap my formula in IFERROR\"\n\nYour columns: **${headers.join(', ')}**\n\nAvailable columns in your dataset: ${headers.map(h => `\`${h}\``).join(', ')}`;
}

function getCleanupResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const colsWithNulls = stats.columns.filter(c => c.nullCount > 0);
  const nullInfo = colsWithNulls.length > 0
    ? `\n\n**Columns with missing values:** ${colsWithNulls.map(c => `\`${c.name}\` (${c.nullCount} nulls)`).join(', ')}`
    : '\n\n**No missing values detected.**';

  return `## 🧹 Data Cleanup Recommendations\n\nBased on your dataset analysis, here are the operations you can apply:\n\n### 1. Text Standardization\n\`\`\`excel\n=TRIM(A2)           // Remove extra whitespace
=PROPER(A2)          // Title Case
=UPPER(A2)           // UPPERCASE
=LOWER(A2)           // lowercase
=CLEAN(A2)           // Remove non-printable characters
=SUBSTITUTE(A2, "old", "new")  // Replace text\n\`\`\`\n
### 2. Missing Value Handling${nullInfo}\n\n- **Remove rows** with null values (use when missing data is small)\n- **Fill forward** — propagate last valid value\n- **Fill with default** — set a specific value for blanks\n- **Statistical fill** — use mean/median for numeric columns\n\n### 3. Use the Tools Panel\n\nClick the **Tools** tab on the left to apply these operations directly to your data with one click.\n\nAvailable columns: **${headers.join(', ')}**`;
}

function getDuplicateResponse(stats: StatsInfo, headers: string[]): string {
  if (stats.duplicateRows === 0) {
    return `## ✅ No Duplicates Found\n\nYour dataset has **${stats.totalRows}** fully unique rows. No deduplication needed.`;
  }

  return `## 🔁 Duplicate Analysis\n\n**${stats.duplicateRows} duplicate rows** detected out of ${stats.totalRows} total rows (${((stats.duplicateRows / stats.totalRows) * 100).toFixed(1)}%).\n\n### Excel Formula to Flag Duplicates\n\n\`\`\`excel\n=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")\n\`\`\`\n\n### Remove Duplicates\n\nIn Excel: **Data > Remove Duplicates**\n\nOr use the formula approach:\n\`\`\`excel\n=UNIQUE(A2:C100)  // Excel 365+\n\`\`\`\n\n### Quick Action\n\nUse the **Deduplicate** tool in the Tools tab to remove all duplicate rows instantly.`;
}

function getAnomalyResponse(stats: StatsInfo, headers: string[]): string {
  const numericCols = stats.columns.filter(c => c.type === 'number');
  const textCols = stats.columns.filter(c => c.type === 'string');
  const issues: string[] = [];

  if (stats.duplicateRows > 0) issues.push(`**${stats.duplicateRows} duplicate rows**`);
  if (stats.missingCells > 0) issues.push(`**${stats.missingCells} missing cells**`);
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(`**${mixedCols.length} mixed-type columns**: ${mixedCols.map(c => c.name).join(', ')}`);
  const emptyCols = stats.columns.filter(c => c.type === 'empty');
  if (emptyCols.length > 0) issues.push(`**${emptyCols.length} empty columns**: ${emptyCols.map(c => c.name).join(', ')}`);

  return `## 🔎 Anomaly Detection Report\n\n### Data Quality Issues${issues.length > 0 ? '\n' + issues.map(i => `- ${i}`).join('\n') : '\n- No critical issues detected'}\n\n### Statistical Outlier Detection\n\nFor numeric columns, use these formulas to flag outliers beyond 2 standard deviations:\n\n${numericCols.length > 0 ? numericCols.slice(0, 3).map(c => `\n**${c.name}:**\n\`\`\`excel\n=IF(ABS(${c.name}2-AVERAGE(${c.name}:${c.name}))>2*STDEV(${c.name}:${c.name}), "OUTLIER", "OK")\n\`\`\``).join('\n') : '_No numeric columns found for outlier detection._'}\n\n### Text Anomaly Checks\n\n${textCols.length > 0 ? `For text columns, check for:\n- Inconsistent casing (mix of uppercase/lowercase)\n- Leading/trailing whitespace\n- Special characters or encoding issues\n\nColumns to check: ${textCols.slice(0, 5).map(c => `\`${c.name}\``).join(', ')}` : '_No text columns found._'}\n\n### Quartile Method (IQR)\n\n\`\`\`excel\n=IF(OR(A2<QUARTILE(A:A,1)-1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1)), A2>QUARTILE(A:A,3)+1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1))), "OUTLIER", "OK")\n\`\`\``;
}

function getDateResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const dateCols = stats.columns.filter(c => c.type === 'date');
  const found = dateCols.length > 0 ? dateCols.map(c => `\`${c.name}\``).join(', ') : 'none detected';

  return `## 📅 Date Handling\n\n### Date Columns Detected: ${found}\n\n### Standardize Date Formats\n\n\`\`\`excel\n// Convert text to date\n=DATEVALUE(A2)\n\n// Custom formatting\n=TEXT(A2, "YYYY-MM-DD")
=TEXT(A2, "MM/DD/YYYY")
=TEXT(A2, "DD-MMM-YYYY")\n\`\`\`\n\n### Date Calculations\n\n\`\`\`excel\n// Days between two dates\n=B2-A2

// Add/subtract days
=A2+30

// Extract components
=YEAR(A2)
=MONTH(A2)
=DAY(A2)
=TEXT(A2, "MMMM")    // Month name
=WEEKDAY(A2)         // Day of week
\n\`\`\`\n\n### Handle Date Text Strings\n\n\`\`\`excel\n// Parse various formats
=DATEVALUE(SUBSTITUTE(A2, ".", "-"))
=LEFT(A2, FIND(" ",A2)-1)  // Extract date from datetime\n\`\`\`\n\nUse the **Tools** tab to apply date standardization to your data.`;
}

function getTextResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  const colList = textCols.length > 0 ? textCols.map(c => `\`${c.name}\``).join(', ') : headers.slice(0, 3).map(h => `\`${h}\``).join(', ');

  return `## ✂️ Text Manipulation Formulas\n\n### Extracting Substrings\n\n\`\`\`excel\n=LEFT(A2, 5)              // First 5 characters
=RIGHT(A2, 4)             // Last 4 characters
=MID(A2, 3, 5)            // 5 chars starting at position 3\n\`\`\`\n\n### Splitting Text (Excel 365+)
\n\`\`\`excel
=TEXTSPLIT(A2, " ")        // Split by space
=TEXTSPLIT(A2, ",")        // Split by comma
=TEXTBEFORE(A2, "@")       // Part before @
=TEXTAFTER(A2, "@")        // Part after @ (domain from email)\n\`\`\`\n\n### Concatenation\n\n\`\`\`excel
=A2 & " " & B2              // Ampersand method
=CONCAT(A2, " ", B2)        // CONCAT function
=TEXTJOIN(", ", TRUE, A2:D2) // Join with delimiter, skip blanks\n\`\`\`\n\n### Search & Replace\n\n\`\`\`excel\n=SUBSTITUTE(A2, "old", "new")
=REPLACE(A2, start, num_chars, "new")
=TRIM(A2)                  // Remove extra spaces\n=CLEAN(A2)                 // Remove non-printable chars\n\`\`\`\n\n**Text columns in your data:** ${colList}`;
}

function getDefaultResponse(stats: StatsInfo, headers: string[]): string {
  return `I understand you want help with your dataset. Here is what I can do:\n\n- **"Summarize my data"** — Get a full overview with quality metrics\n- **"Generate a VLOOKUP formula"** — Get lookup formulas for your columns\n- **"Clean the data"** — Get recommendations for text trimming, missing values, etc.\n- **"Find duplicates"** — Analyze and remove duplicate rows\n- **"Detect anomalies"** — Find outliers and data quality issues\n- **"Handle dates in [column]"** — Date standardization formulas\n- **"Extract text from [column]"** — Text manipulation formulas\n\nYour dataset has **${stats.totalRows} rows** and **${stats.totalCols} columns**: ${headers.join(', ')}`;
}
