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
  if (/^\s*(hello|hi|hey|howdy|greetings|good\s*(morning|afternoon|evening)|yo|sup)\b/i.test(msg)) {
    return `Hello! I'm your **Excel Copilot** assistant. Here's what I can do for you:

- **Formula Help** — Ask me about any Excel formula (VLOOKUP, IF, SUMIF, INDEX/MATCH, etc.)
- **Data Cleanup** — I'll guide you through trimming, standardizing, and fixing data
- **Analysis** — Upload data and I'll find duplicates, anomalies, and quality issues
- **Text Manipulation** — Split, extract, concatenate, and transform text

**To get started**, upload a spreadsheet file using the upload area on the right, or ask me any Excel question right now!`;
  }

  if (msg.includes('vlookup') || msg.includes('xlookup')) {
    return `## Lookup Formulas

### XLOOKUP (Recommended \u2014 Excel 365+)

\`\`\`excel
=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])

// Example: Find an employee\'s department
=XLOOKUP(F2, A:A, C:C, "Not Found")
\`\`\`

### VLOOKUP (Classic)

\`\`\`excel
=VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])

// Example:
=VLOOKUP(F2, A:C, 3, FALSE)
\`\`\`

### INDEX/MATCH (Most Flexible)

\`\`\`excel
=INDEX(return_range, MATCH(lookup_value, lookup_range, 0))

// Example:
=INDEX(C:C, MATCH(F2, A:A, 0))
\`\`\`

**Tip:** Upload your data and I'll generate formulas using your actual column names!`;
  }

  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('if function')) {
    return `## IF Formula Guide

### Basic IF
\`\`\`excel
=IF(A2>100, "High", "Low")
\`\`\`

### Nested IF
\`\`\`excel
=IF(A2>100, "High", IF(A2>50, "Medium", "Low"))
\`\`\`

### IFS (Excel 365+)
\`\`\`excel
=IFS(A2>100, "High", A2>50, "Medium", TRUE, "Low")
\`\`\`

### IFERROR
\`\`\`excel
=IFERROR(VLOOKUP(A2, Sheet2!A:B, 2, FALSE), "Not Found")
\`\`\`

Upload your data and I'll write custom formulas for your columns!`;
  }

  if (msg.includes('sumif') || msg.includes('countif') || msg.includes('averageif')) {
    return `## Conditional Aggregation Formulas

### SUMIF / SUMIFS
\`\`\`excel
=SUMIF(range, criteria, [sum_range])
=SUMIFS(D:D, A:A, ">100", B:B, "Sales")
\`\`\`

### COUNTIF / COUNTIFS
\`\`\`excel
=COUNTIF(A:A, ">0")
=COUNTIFS(A:A, "Sales", B:B, ">1000")
\`\`\`

### AVERAGEIF / AVERAGEIFS
\`\`\`excel
=AVERAGEIF(A:A, ">0")
=AVERAGEIFS(C:C, A:A, "Region1", B:B, "Q1")
\`\`\`

**Upload your data** and I'll generate these with your actual column names!`;
  }

  if (msg.includes('pivot') || msg.includes('pivot table')) {
    return `## Pivot Table Guide

### How to Create a Pivot Table

1. Select your data range
2. Go to **Insert > PivotTable**
3. Choose where to place it
4. Drag fields to **Rows**, **Columns**, **Values**, and **Filters**

### Common Tips
- **Summarize by:** Right-click > Summarize Values By > Sum/Count/Average
- **Group dates:** Right-click date > Group > Months/Quarters/Years
- **Refresh:** Right-click > Refresh

**Upload your spreadsheet** and I can suggest the best pivot table structure!`;
  }

  if (msg.includes('remove duplicate') || msg.includes('dedup') || msg.includes('unique')) {
    return `## Finding & Removing Duplicates

### Method 1: Built-in Tool
1. Select data > **Data > Remove Duplicates**
2. Choose columns > Click OK

### Method 2: UNIQUE Formula (Excel 365+)
\`\`\`excel
=UNIQUE(A2:C100)  // Returns unique rows
\`\`\`

### Method 3: Flag Duplicates
\`\`\`excel
=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")
\`\`\`

**Upload your file** and I'll analyze duplicates in your data!`;
  }

  if (msg.includes('clean') || msg.includes('trim') || msg.includes('whitespace') || msg.includes('format')) {
    return `## Data Cleaning Guide

### Remove Extra Spaces
\`\`\`excel
=TRIM(A2)          // Remove extra spaces
=CLEAN(A2)         // Remove non-printable characters
\`\`\`

### Text Case
\`\`\`excel
=PROPER(A2)  // Title Case
=UPPER(A2)  // UPPERCASE
=LOWER(A2)  // lowercase
\`\`\`

### Handle Missing Values
\`\`\`excel
=IF(ISBLANK(A2), "N/A", A2)   // Replace blanks
=IFERROR(A2, 0)                  // Replace errors
\`\`\`

**Upload your file** and use the Tools tab to apply these with one click!`;
  }

  if (msg.includes('help') || msg.includes('what can you do') || msg.includes('features')) {
    return `## What I Can Do

### With Your Data (upload a file first):
- **Summarize** your entire dataset with quality metrics
- **Generate formulas** using your actual column names
- **Find duplicates** and suggest removal strategies
- **Detect anomalies** \u2014 outliers, missing values, mixed types
- **Clean data** \u2014 trim, fix cases, standardize, fill blanks

### Without Data (right now):
- **Formula tutorials** \u2014 ask about any Excel function
- **Best practices** \u2014 data cleaning tips and tricks
- **Pivot table guidance** \u2014 how to structure and use them

**Try asking:** "How do I use XLOOKUP?" or "Explain SUMIF formula"`;
  }

  return `I'd love to help with that! To give you the most **accurate and personalized** response, please upload your spreadsheet first.

In the meantime, I can help with:
- **Excel formula tutorials** \u2014 ask about any function
- **Data cleaning tips** \u2014 best practices and techniques
- **General Excel questions** \u2014 pivot tables, charts, shortcuts

**Try asking:** "How does XLOOKUP work?" or "How to remove duplicates?"`;
}

function getSummaryResponse(stats: StatsInfo, headers: string[]): string {
  const missingPct = ((stats.missingCells / stats.totalCells) * 100).toFixed(1);
  const dupPct = ((stats.duplicateRows / stats.totalRows) * 100).toFixed(1);

  let colBreakdown = '';
  for (const col of stats.columns) {
    const icon = { string: 'Aa', number: '#', date: 'D', boolean: 'T/F', mixed: '~', empty: 'empty' }[col.type] || '?';
    const nullBar = '\u2588'.repeat(Math.round((col.nullCount / stats.totalRows) * 20)) + '\u2591'.repeat(Math.max(0, 20 - Math.round((col.nullCount / stats.totalRows) * 20)));
    colBreakdown += `| ${col.name} | ${icon} | ${col.nonNull}/${stats.totalRows} | ${col.unique} unique | ${nullBar} ${col.nullCount} null |\n`;
  }

  let quality = 'Good';
  const issues: string[] = [];
  if (parseFloat(missingPct) > 10) { quality = 'Fair'; issues.push(`${missingPct}% missing values`); }
  if (parseFloat(missingPct) > 25) { quality = 'Poor'; }
  if (stats.duplicateRows > 0) { issues.push(`${stats.duplicateRows} duplicate rows`); }
  if (stats.columns.some(c => c.type === 'mixed')) { issues.push('Mixed-type columns detected'); }

  const issueStr = issues.length > 0 ? `**Issues Found:** ${issues.join(', ')}` : '**No critical issues detected.**';

  return `## Dataset Overview

| Metric | Value |
|--------|-------|
| **Rows** | ${stats.totalRows.toLocaleString()} |
| **Columns** | ${stats.totalCols} |
| **Total Cells** | ${stats.totalCells.toLocaleString()} |
| **Missing Cells** | ${stats.missingCells.toLocaleString()} (${missingPct}%) |
| **Duplicate Rows** | ${stats.duplicateRows} (${dupPct}%) |
| **Data Quality** | ${quality} |

### Column Breakdown

| Column | Type | Filled | Uniqueness | Null Distribution |
|--------|------|--------|-------------|------------------|
${colBreakdown}
${issueStr}

Use the **Tools** tab to apply cleanup operations, or ask me to generate specific formulas for any column.`;
}

function getFormulaResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const realCols = headers.filter(h => !h.startsWith('Column_'));
  const col = realCols[0] || headers[0] || 'A';
  const col2 = realCols[1] || headers[1] || 'B';

  if (msg.includes('lookup') || msg.includes('vlookup') || msg.includes('xlookup')) {
    return `## Lookup Formula Generated

### XLOOKUP (Recommended)

\`\`\`excel
=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])

// Example with your data:
=XLOOKUP(A2, ${col}:${col}, ${col2}:${col2}, "Not Found", 0, 1)
\`\`\`

### VLOOKUP (Legacy)

\`\`\`excel
=VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])

// Example with your data:
=VLOOKUP(A2, A:B, 2, FALSE)
\`\`\`

### INDEX/MATCH (Most Flexible)

\`\`\`excel
=INDEX(return_array, MATCH(lookup_value, lookup_array, 0))

// Example with your data:
=INDEX(${col2}:${col2}, MATCH(A2, ${col}:${col}, 0))
\`\`\`

**Tip:** XLOOKUP is available in Excel 365/2021+. Use INDEX/MATCH for maximum compatibility.`;
  }

  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('categoriz') || msg.includes('classify')) {
    return `## Conditional Formula Generated

### Nested IF

\`\`\`excel
=IF(condition1, value_if_true1, IF(condition2, value_if_true2, value_if_false))

// Example \u2014 Categorize values in ${col}:
=IF(${col}2>100, "High", IF(${col}2>50, "Medium", "Low"))
\`\`\`

### IFS (Excel 365+)

\`\`\`excel
=IFS(${col}2>100, "High", ${col}2>50, "Medium", TRUE, "Low")
\`\`\`

### IFERROR Wrapper

\`\`\`excel
=IFERROR(your_formula, "Error: Check input")
\`\`\`

**Best Practice:** Wrap your formulas in IFERROR to keep dashboards clean.`;
  }

  if (msg.includes('sumif') || msg.includes('sum') || msg.includes('total') || msg.includes('aggregate')) {
    return `## Aggregation Formulas

### SUMIF / SUMIFS

\`\`\`excel
=SUMIF(range, criteria, [sum_range])
=SUMIFS(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2])

// Example with your data:
=SUMIFS(${col2}:${col2}, ${col}:${col}, ">100")
\`\`\`

### COUNTIF / COUNTIFS

\`\`\`excel
=COUNTIF(${col}:${col}, "criteria")
=COUNTIFS(${col}:${col}, "criteria1", ${col2}:${col2}, "criteria2")
\`\`\`

### AVERAGEIF / AVERAGEIFS

\`\`\`excel
=AVERAGEIF(${col}:${col}, ">0")
=AVERAGEIFS(${col2}:${col2}, ${col}:${col}, ">100")
\`\`\`

Available columns: **${headers.join(', ')}**`;
  }

  return `## Formula Helper

I can generate formulas for your dataset. Try asking me about:

- **Lookups**: "Generate an XLOOKUP formula"
- **Conditionals**: "Write a nested IF formula"
- **Aggregations**: "Create SUMIF/COUNTIF formulas"
- **Error handling**: "Wrap my formula in IFERROR"

Your columns: **${headers.join(', ')}**`;
}

function getCleanupResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const colsWithNulls = stats.columns.filter(c => c.nullCount > 0);
  const nullInfo = colsWithNulls.length > 0
    ? `\n\n**Columns with missing values:** ${colsWithNulls.map(c => `\`${c.name}\` (${c.nullCount} nulls)`).join(', ')}`
    : '\n\n**No missing values detected.**';

  return `## Data Cleanup Recommendations

Based on your dataset analysis, here are the operations you can apply:

### 1. Text Standardization
\`\`\`excel
=TRIM(A2)           // Remove extra whitespace
=PROPER(A2)          // Title Case
=UPPER(A2)           // UPPERCASE
=LOWER(A2)           // lowercase
=CLEAN(A2)           // Remove non-printable characters
=SUBSTITUTE(A2, "old", "new")  // Replace text
\`\`\`

### 2. Missing Value Handling${nullInfo}

- **Remove rows** with null values (use when missing data is small)
- **Fill forward** \u2014 propagate last valid value
- **Fill with default** \u2014 set a specific value for blanks
- **Statistical fill** \u2014 use mean/median for numeric columns

### 3. Use the Tools Panel

Click the **Tools** tab on the left to apply these operations directly to your data with one click.

Available columns: **${headers.join(', ')}**`;
}

function getDuplicateResponse(stats: StatsInfo, headers: string[]): string {
  if (stats.duplicateRows === 0) {
    return `## No Duplicates Found

Your dataset has **${stats.totalRows}** fully unique rows. No deduplication needed.`;
  }

  return `## Duplicate Analysis

**${stats.duplicateRows} duplicate rows** detected out of ${stats.totalRows} total rows (${((stats.duplicateRows / stats.totalRows) * 100).toFixed(1)}%).

### Excel Formula to Flag Duplicates

\`\`\`excel
=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")
\`\`\`

### Remove Duplicates

In Excel: **Data > Remove Duplicates**

Or use the formula approach:
\`\`\`excel
=UNIQUE(A2:C100)  // Excel 365+
\`\`\`

### Quick Action

Use the **Deduplicate** tool in the Tools tab to remove all duplicate rows instantly.`;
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

  return `## Anomaly Detection Report

### Data Quality Issues${issues.length > 0 ? '\n' + issues.map(i => `- ${i}`).join('\n') : '\n- No critical issues detected'}

### Statistical Outlier Detection

For numeric columns, use these formulas to flag outliers beyond 2 standard deviations:

${numericCols.length > 0 ? numericCols.slice(0, 3).map(c => `\n**${c.name}:**
\`\`\`excel
=IF(ABS(${c.name}2-AVERAGE(${c.name}:${c.name}))>2*STDEV(${c.name}:${c.name}), "OUTLIER", "OK")
\`\`\``).join('\n') : '_No numeric columns found for outlier detection._'}

### Text Anomaly Checks

${textCols.length > 0 ? `For text columns, check for:\n- Inconsistent casing (mix of uppercase/lowercase)\n- Leading/trailing whitespace\n- Special characters or encoding issues\n\nColumns to check: ${textCols.slice(0, 5).map(c => `\`${c.name}\``).join(', ')}` : '_No text columns found._'}

### Quartile Method (IQR)

\`\`\`excel
=IF(OR(A2<QUARTILE(A:A,1)-1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1)), A2>QUARTILE(A:A,3)+1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1))), "OUTLIER", "OK")
\`\`\``;
}

function getDateResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const dateCols = stats.columns.filter(c => c.type === 'date');
  const found = dateCols.length > 0 ? dateCols.map(c => `\`${c.name}\``).join(', ') : 'none detected';

  return `## Date Handling

### Date Columns Detected: ${found}

### Standardize Date Formats

\`\`\`excel
// Convert text to date
=DATEVALUE(A2)

// Custom formatting
=TEXT(A2, "YYYY-MM-DD")
=TEXT(A2, "MM/DD/YYYY")
=TEXT(A2, "DD-MMM-YYYY")
\`\`\`

### Date Calculations

\`\`\`excel
// Days between two dates
=B2-A2

// Add/subtract days
=A2+30

// Extract components
=YEAR(A2)
=MONTH(A2)
=DAY(A2)
=TEXT(A2, "MMMM")    // Month name
=WEEKDAY(A2)         // Day of week
\`\`\`

Use the **Tools** tab to apply date standardization to your data.`;
}

function getTextResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  const colList = textCols.length > 0 ? textCols.map(c => `\`${c.name}\``).join(', ') : headers.slice(0, 3).map(h => `\`${h}\``).join(', ');

  return `## Text Manipulation Formulas

### Extracting Substrings

\`\`\`excel
=LEFT(A2, 5)              // First 5 characters
=RIGHT(A2, 4)             // Last 4 characters
=MID(A2, 3, 5)            // 5 chars starting at position 3
\`\`\`

### Splitting Text (Excel 365+)

\`\`\`excel
=TEXTSPLIT(A2, " ")        // Split by space
=TEXTSPLIT(A2, ",")        // Split by comma
=TEXTBEFORE(A2, "@")       // Part before @
=TEXTAFTER(A2, "@")        // Part after @ (domain from email)
\`\`\`

### Concatenation

\`\`\`excel
=A2 & " " & B2              // Ampersand method
=CONCAT(A2, " ", B2)        // CONCAT function
=TEXTJOIN(", ", TRUE, A2:D2) // Join with delimiter, skip blanks
\`\`\`

### Search & Replace

\`\`\`excel
=SUBSTITUTE(A2, "old", "new")
=REPLACE(A2, start, num_chars, "new")
=TRIM(A2)                  // Remove extra spaces
=CLEAN(A2)                 // Remove non-printable chars
\`\`\`

**Text columns in your data:** ${colList}`;
}

function getDefaultResponse(stats: StatsInfo, headers: string[]): string {
  return `I understand you want help with your dataset. Here is what I can do:

- **"Summarize my data"** \u2014 Get a full overview with quality metrics
- **"Generate a VLOOKUP formula"** \u2014 Get lookup formulas for your columns
- **"Clean the data"** \u2014 Get recommendations for text trimming, missing values, etc.
- **"Find duplicates"** \u2014 Analyze and remove duplicate rows
- **"Detect anomalies"** \u2014 Find outliers and data quality issues
- **"Handle dates in [column]"** \u2014 Date standardization formulas
- **"Extract text from [column]"** \u2014 Text manipulation formulas

Your dataset has **${stats.totalRows} rows** and **${stats.totalCols} columns**: ${headers.join(', ')}`;
}
