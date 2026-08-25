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

interface CopilotResult {
  response: string;
  operation?: string;
  operationLabel?: string;
  options?: Record<string, unknown>;
}

export async function POST(request: NextRequest) {
  try {
    const { message, stats, headers } = (await request.json()) as {
      message: string;
      stats: StatsInfo | null;
      headers: string[];
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ response: 'Please type a question or instruction for me to help with.' });
    }

    const result = generateCopilotResponse(message.trim(), stats || null, headers || []);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Copilot error:', error);
    return NextResponse.json(
      { error: 'Failed to generate response' },
      { status: 500 }
    );
  }
}

function generateCopilotResponse(message: string, stats: StatsInfo | null, headers: string[]): CopilotResult {
  const lowerMsg = message.toLowerCase();

  // Greetings - always handle first
  if (/^\s*(hello|hi|hey|howdy|greetings|good\s*(morning|afternoon|evening)|yo|sup|hola)\b/i.test(lowerMsg)) {
    if (!stats) {
      return { response: getWelcomeResponse() };
    }
    return { response: `Hello! I can see you have **${stats.totalRows} rows** and **${stats.totalCols} columns** loaded. Here's what I can do for you right now:

- **"Summarize my data"** — Full dataset overview with quality metrics
- **"Generate a VLOOKUP"** — Custom formulas using your columns
- **"Clean the data"** — Trim, fix cases, handle missing values
- **"Find duplicates"** — Analyze and remove duplicate rows
- **"Detect anomalies"** — Find outliers and data quality issues

Your columns: **${headers.slice(0, 6).join(', ')}**${headers.length > 6 ? '...' : ''}` };
  }

  // Help / what can you do
  if (lowerMsg.includes('help') || lowerMsg.includes('what can you do') || lowerMsg.includes('features') || lowerMsg.includes('capability') || lowerMsg.includes('how to use') || lowerMsg.includes('guide') || lowerMsg.includes('tutorial') || lowerMsg.includes('getting started')) {
    return { response: getHelpResponse(stats, headers) };
  }

  // If no data loaded, provide rich educational responses
  if (!stats) {
    return { response: getNoDataResponse(lowerMsg) };
  }

  // COPILOT function syntax
  if (lowerMsg.includes('copilot(') || lowerMsg.includes('copilot function') || lowerMsg.includes('=copilot')) {
    return { response: getCOPILOTResponse(stats, headers) };
  }

  // Formula generation
  if (lowerMsg.includes('formula') || lowerMsg.includes('lookup') || lowerMsg.includes('vlookup') || lowerMsg.includes('xlookup') || lowerMsg.includes('index') || lowerMsg.includes('match') || lowerMsg.includes('if(') || lowerMsg.includes('sumif') || lowerMsg.includes('countif') || lowerMsg.includes('averageif') || lowerMsg.includes('concat') || lowerMsg.includes('textjoin') || lowerMsg.includes('left(') || lowerMsg.includes('right(') || lowerMsg.includes('mid(') || lowerMsg.includes('len(') || lowerMsg.includes('trim(') || lowerMsg.includes('substitute')) {
    return { response: getFormulaResponse(lowerMsg, stats, headers) };
  }

  // Data cleanup
  if (lowerMsg.includes('clean') || lowerMsg.includes('trim') || lowerMsg.includes('whitespace') || lowerMsg.includes('remove blank') || lowerMsg.includes('remove empty') || lowerMsg.includes('standardize') || lowerMsg.includes('format') || lowerMsg.includes('fix')) {
    // Auto-apply trim for specific requests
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

  // Duplicate handling
  if (lowerMsg.includes('duplicate') || lowerMsg.includes('dedup') || lowerMsg.includes('unique')) {
    if (stats && stats.duplicateRows > 0 && (lowerMsg.includes('remove') || lowerMsg.includes('dedup') || lowerMsg.includes('find and remove'))) {
      const response = getDuplicateResponse(stats, headers);
      return { response, operation: 'remove_duplicates', operationLabel: 'Remove Duplicates' };
    }
    return { response: getDuplicateResponse(stats, headers) };
  }

  // Anomaly / outlier detection
  if (lowerMsg.includes('anomal') || lowerMsg.includes('outlier') || lowerMsg.includes('error') || lowerMsg.includes('invalid') || lowerMsg.includes('suspect') || lowerMsg.includes('quality')) {
    return { response: getAnomalyResponse(stats, headers) };
  }

  // Date handling
  if (lowerMsg.includes('date') || lowerMsg.includes('time') || lowerMsg.includes('timestamp')) {
    return { response: getDateResponse(lowerMsg, stats, headers) };
  }

  // Summary / overview
  if (lowerMsg.includes('summar') || lowerMsg.includes('overview') || lowerMsg.includes('describe') || lowerMsg.includes('what') || lowerMsg.includes('tell me about') || lowerMsg.includes('analyze') || lowerMsg.includes('inspect')) {
    return { response: getSummaryResponse(stats, headers) };
  }

  // Text manipulation
  if (lowerMsg.includes('text') || lowerMsg.includes('split') || lowerMsg.includes('extract') || lowerMsg.includes('concat') || lowerMsg.includes('upper') || lowerMsg.includes('lower') || lowerMsg.includes('proper') || lowerMsg.includes('capitalize') || lowerMsg.includes('separate') || lowerMsg.includes('combine') || lowerMsg.includes('merge')) {
    return { response: getTextResponse(lowerMsg, stats, headers) };
  }

  // Pivot table
  if (lowerMsg.includes('pivot') || lowerMsg.includes('cross tab') || lowerMsg.includes('crosstab')) {
    return { response: getPivotResponse(stats, headers) };
  }

  // Chart / visualization
  if (lowerMsg.includes('chart') || lowerMsg.includes('graph') || lowerMsg.includes('visual') || lowerMsg.includes('plot') || lowerMsg.includes('dashboard')) {
    return { response: getChartResponse(stats, headers) };
  }

  // Specific column queries
  if (lowerMsg.includes('column') || lowerMsg.includes('row') || lowerMsg.includes('field')) {
    return { response: getColumnResponse(lowerMsg, stats, headers) };
  }

  // Scenario / what-if
  if (lowerMsg.includes('scenario') || lowerMsg.includes('what if') || lowerMsg.includes('forecast') || lowerMsg.includes('predict') || lowerMsg.includes('projection') || lowerMsg.includes('trend')) {
    return { response: getScenarioResponse(stats, headers) };
  }

  // Compare
  if (lowerMsg.includes('compare') || lowerMsg.includes('difference') || lowerMsg.includes('vs') || lowerMsg.includes('versus') || lowerMsg.includes('between')) {
    return { response: getCompareResponse(stats, headers) };
  }

  // Default contextual response
  return { response: getDefaultResponse(stats, headers) };
}

function getWelcomeResponse(): string {
  return `# Welcome to Excel Copilot

I'm your **AI-powered Excel assistant**. I can help you with formulas, data cleanup, analysis, and more.

## Quick Start

### No file needed — Ask me about:
- **Formulas**: "How does XLOOKUP work?" or "Explain SUMIF"
- **Techniques**: "How to remove duplicates?" or "Best way to clean data"
- **Concepts**: "What is a pivot table?" or "Explain conditional formatting"

### With a file — Upload to unlock:
- **Smart Analysis**: Summarize your dataset, detect issues
- **Custom Formulas**: Generated for your actual column names
- **One-Click Cleanup**: Trim, standardize, fill blanks
- **Anomaly Detection**: Find outliers and quality problems

## Try These

| Ask This | Get This |
|----------|----------|
| "Generate a VLOOKUP formula" | Custom lookup formula |
| "How to remove duplicates" | Step-by-step guide |
| "Explain INDEX/MATCH" | Formula tutorial with examples |
| "Clean the data" | Personalized cleanup plan |

**Upload a spreadsheet** to unlock the full experience!`;
}

function getHelpResponse(stats: StatsInfo | null, headers: string[]): string {
  if (!stats) {
    return `# What I Can Do

## Without Data (Right Now)
- **Formula Tutorials** — Ask about any Excel function (VLOOKUP, IF, SUMIF, etc.)
- **Data Cleaning Tips** — Best practices and techniques
- **Pivot Table Guidance** — How to create and use them
- **General Excel Questions** — Shortcuts, charts, formatting

## With Uploaded Data
- **Smart Summarize** — Full dataset overview with quality metrics
- **Custom Formulas** — Generated using your actual column names
- **Duplicate Detection** — Find and remove duplicate rows
- **Anomaly Detection** — Outliers, missing values, mixed types
- **Data Cleanup** — Trim, fix cases, standardize, fill blanks
- **Date Standardization** — Convert and normalize date formats
- **Text Manipulation** — Split, extract, concatenate columns
- **Scenario Analysis** — What-if projections and trends
- **Column Insights** — Deep dive into specific columns

## COPILOT Formula

Use the =COPILOT() function directly:
\`\`\`excel
=COPILOT("Extract company name", B12)
=COPILOT("Categorize by size", A2:A100)
=COPILOT("Find anomalies in", D:D)
\`\`\`

## Try Asking
- "How does XLOOKUP work?"
- "Generate a SUMIF formula"
- "How to remove duplicates?"
- "Explain pivot tables"`;
  }

  return `# Available Actions for Your Data

You have **${stats.totalRows} rows** and **${stats.totalCols} columns** loaded.

## Analysis
| Command | Description |
|---------|-------------|
| "Summarize my data" | Full overview with quality metrics |
| "Detect anomalies" | Find outliers and data issues |
| "Find duplicates" | Analyze duplicate rows |

## Formulas (uses your columns)
| Command | Description |
|---------|-------------|
| "Generate a VLOOKUP" | Custom lookup formula |
| "Create SUMIF formula" | Conditional aggregation |
| "Write IF condition" | Categorization formulas |

## Cleanup
| Command | Description |
|---------|-------------|
| "Clean the data" | Full cleanup recommendations |
| "Fix date formats" | Standardize all dates |
| "Standardize text" | Fix casing and whitespace |

## Advanced
| Command | Description |
|---------|-------------|
| "Scenario analysis" | What-if projections |
| "Compare columns" | Cross-column analysis |
| "Create a pivot table" | Pivot table guidance |

**Your columns:** ${headers.map(h => `\`${h}\``).join(', ')}`;
}

function getNoDataResponse(msg: string): string {
  // VLOOKUP / XLOOKUP / INDEX MATCH
  if (msg.includes('vlookup') || msg.includes('xlookup') || msg.includes('lookup') || msg.includes('index match') || msg.includes('index/match')) {
    return `## Lookup Formulas

### XLOOKUP (Recommended — Excel 365+)

\`\`\`excel
=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])

// Example: Find an employee's department
=XLOOKUP(F2, A:A, C:C, "Not Found")
\`\`\`

### VLOOKUP (Classic)

\`\`\`excel
=VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])

// Example: Look up price by product ID
=VLOOKUP(E2, A:D, 4, FALSE)
\`\`\`

### INDEX/MATCH (Most Flexible)

\`\`\`excel
=INDEX(return_range, MATCH(lookup_value, lookup_range, 0))

// Example: Two-way lookup
=INDEX(B2:F100, MATCH(H1, A2:A100, 0), MATCH(H2, B1:F1, 0))
\`\`\`

### Key Differences
| Feature | XLOOKUP | VLOOKUP | INDEX/MATCH |
|---------|---------|---------|-------------|
| Excel version | 365+ | All | All |
| Search direction | Left/Right | Right only | Left/Right |
| Default match | Exact | Approximate | Exact |
| Multiple criteria | Yes | No | Yes |

**Tip:** Upload your data and I'll generate formulas using your actual column names!`;
  }

  // IF / Conditional
  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('if function') || msg.includes('ifs') || msg.includes('nested if')) {
    return `## Conditional Formulas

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

### SWITCH (Cleaner than nested IF)
\`\`\`excel
=SWITCH(A2, "Pending", "Awaiting", "Done", "Completed", "Other")
\`\`\`

Upload your data and I'll write custom conditional formulas for your columns!`;
  }

  // SUMIF / COUNTIF / AVERAGEIF
  if (msg.includes('sumif') || msg.includes('countif') || msg.includes('averageif') || msg.includes('sumifs') || msg.includes('countifs') || msg.includes('conditional') && msg.includes('sum') || msg.includes('conditional') && msg.includes('count')) {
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

### MAXIFS / MINIFS (Excel 365+)
\`\`\`excel
=MAXIFS(D:D, B:B, "Sales")  // Max value in Sales
=MINIFS(D:D, C:C, ">2024-01-01")  // Min after date
\`\`\`

Upload your data and I'll generate these with your actual column names!`;
  }

  // Text functions
  if (msg.includes('text') || msg.includes('split') || msg.includes('extract') || msg.includes('concat') || msg.includes('upper') || msg.includes('lower') || msg.includes('proper') || msg.includes('capitalize') || msg.includes('left(') || msg.includes('right(') || msg.includes('mid(') || msg.includes('substitute') || msg.includes('replace') || msg.includes('trim') || msg.includes('clean')) {
    return `## Text Manipulation Formulas

### Extracting Substrings
\`\`\`excel
=LEFT(A2, 5)              // First 5 characters
=RIGHT(A2, 4)             // Last 4 characters
=MID(A2, 3, 5)            // 5 chars starting at position 3
=LEN(A2)                  // Character count
=FIND("@", A2)            // Find position of @
\`\`\`

### Splitting (Excel 365+)
\`\`\`excel
=TEXTSPLIT(A2, " ")        // Split by space
=TEXTSPLIT(A2, ",")        // Split by comma
=TEXTBEFORE(A2, "@")       // Part before @
=TEXTAFTER(A2, "@")        // Part after @
\`\`\`

### Concatenation
\`\`\`excel
=A2 & " " & B2                    // Ampersand
=CONCAT(A2, " ", B2)              // CONCAT
=TEXTJOIN(", ", TRUE, A2:D2)     // Join with delimiter
\`\`\`

### Cleaning
\`\`\`excel
=TRIM(A2)          // Remove extra spaces
=CLEAN(A2)         // Remove non-printable chars
=SUBSTITUTE(A2, "old", "new")  // Replace text
=REPLACE(A2, start, num_chars, "new")
\`\`\`

### Case Conversion
\`\`\`excel
=PROPER(A2)  // Title Case
=UPPER(A2)  // UPPERCASE
=LOWER(A2)  // lowercase
\`\`\`

Upload your file and I'll apply these to your actual data!`;
  }

  // Date formulas
  if (msg.includes('date') || msg.includes('time') || msg.includes('timestamp') || msg.includes('today') || msg.includes('now()')) {
    return `## Date & Time Formulas

### Current Date/Time
\`\`\`excel
=TODAY()      // Current date
=NOW()        // Current date + time
\`\`\`

### Convert Text to Date
\`\`\`excel
=DATEVALUE("2024-01-15")
=DATE(2024, 1, 15)
\`\`\`

### Date Formatting
\`\`\`excel
=TEXT(A2, "YYYY-MM-DD")
=TEXT(A2, "MM/DD/YYYY")
=TEXT(A2, "DD-MMM-YYYY")
=TEXT(A2, "MMMM D, YYYY")  // January 15, 2024
\`\`\`

### Date Calculations
\`\`\`excel
=B2-A2                          // Days between dates
=EDATE(A2, 3)                   // Add 3 months
=EOMONTH(A2, 0)                 // End of month
=NETWORKDAYS(A2, B2)            // Business days
=YEARFRAC(A2, B2)               // Year fraction
\`\`\`

### Extract Components
\`\`\`excel
=YEAR(A2)     // 2024
=MONTH(A2)    // 1-12
=DAY(A2)      // 1-31
=WEEKDAY(A2)  // 1 (Sun) - 7 (Sat)
=TEXT(A2, "MMMM")  // Month name
\`\`\`

Upload your data and I'll standardize your date columns!`;
  }

  // Pivot tables
  if (msg.includes('pivot') || msg.includes('pivot table')) {
    return `## Pivot Table Guide

### How to Create a Pivot Table
1. Select your data range
2. Go to **Insert > PivotTable**
3. Choose where to place it (New/Existing worksheet)
4. Drag fields to **Rows**, **Columns**, **Values**, and **Filters**

### Common Pivot Operations
| Operation | How |
|-----------|-----|
| Change summary | Right-click > Summarize Values By > Sum/Count/Average |
| Group dates | Right-click date > Group > Months/Quarters/Years |
| Refresh data | Right-click > Refresh All |
| Add calculated field | PivotTable Analyze > Fields, Items & Sets |
| Slicers | PivotTable Analyze > Insert Slicer |

### Tips
- Use **Recommended PivotTables** (Insert > Recommended) for quick start
- **GETPIVOTDATA** formula pulls specific values from a pivot
- Use **Timeline** slicer for date filtering

Upload your spreadsheet and I'll suggest the best pivot table structure!`;
  }

  // Remove duplicates
  if (msg.includes('remove duplicate') || msg.includes('dedup') || msg.includes('unique') || msg.includes('duplicate')) {
    return `## Finding & Removing Duplicates

### Method 1: Built-in Tool
1. Select data > **Data > Remove Duplicates**
2. Choose columns > Click OK

### Method 2: UNIQUE Formula (Excel 365+)
\`\`\`excel
=UNIQUE(A2:C100)  // Returns unique rows
=UNIQUE(A2:A100)  // Unique values in one column
=UNIQUE(A2:A100, FALSE, TRUE)  // Values that appear exactly once
\`\`\`

### Method 3: Flag Duplicates
\`\`\`excel
=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")
=IF(COUNTIFS($A$2:A2, A2, $B$2:B2, B2)>1, "DUP", "OK")  // Multi-column
\`\`\`

### Method 4: Conditional Formatting
1. Select range > **Home > Conditional Formatting > Duplicate Values**
2. Choose formatting (color, icons)

Upload your file and I'll analyze duplicates in your data!`;
  }

  // Charts
  if (msg.includes('chart') || msg.includes('graph') || msg.includes('visual') || msg.includes('plot')) {
    return `## Excel Chart Guide

### Creating Charts
1. Select your data
2. Go to **Insert > Charts**
3. Choose chart type

### Chart Types
| Type | Best For |
|------|----------|
| Column/Bar | Comparing categories |
| Line | Trends over time |
| Pie | Proportions of a whole |
| Scatter | Relationships between variables |
| Area | Cumulative trends |
| Combo | Multiple data types |

### Quick Chart Tips
- **Alt + F1** — Instant chart on same sheet
- **F11** — Chart on new chart sheet
- **Recommended Charts** — Let Excel suggest the best type
- Use **Sparklines** for in-cell mini charts
- **Dynamic charts** with tables auto-update

### Advanced
\`\`\`excel
// Dynamic chart title
="Sales Report - " & TEXT(TODAY(), "MMMM YYYY")
\`\`\`

Upload your data and I'll recommend the best chart types!`;
  }

  // Keyboard shortcuts
  if (msg.includes('shortcut') || msg.includes('hotkey') || msg.includes('key')) {
    return `## Essential Excel Shortcuts

### Navigation
| Shortcut | Action |
|----------|--------|
| Ctrl + Home | Go to A1 |
| Ctrl + End | Go to last used cell |
| Ctrl + Arrow | Jump to edge of data |
| Ctrl + G | Go To dialog |
| Ctrl + Page Down/Up | Switch worksheets |

### Editing
| Shortcut | Action |
|----------|--------|
| F2 | Edit cell |
| Ctrl + D | Fill down |
| Ctrl + R | Fill right |
| Alt + = | AutoSum |
| Ctrl + ; | Insert current date |
| Ctrl + Shift + ; | Insert current time |

### Formatting
| Shortcut | Action |
|----------|--------|
| Ctrl + 1 | Format cells |
| Ctrl + Shift + ~ | General format |
| Ctrl + Shift + $ | Currency format |
| Ctrl + Shift + % | Percentage format |
| Ctrl + B/I/U | Bold/Italic/Underline |

### Data
| Shortcut | Action |
|----------|--------|
| Ctrl + T | Create table |
| Alt + F1 | Insert chart |
| Ctrl + Shift + L | Toggle filters |
| Alt + D + F + F | Advanced filter |`;
  }

  // Conditional formatting
  if (msg.includes('conditional format') || msg.includes('color scale') || msg.includes('data bar') || msg.includes('icon set')) {
    return `## Conditional Formatting Guide

### Quick Rules
1. Select range > **Home > Conditional Formatting**
2. Choose rule type

### Rule Types
| Type | Use Case |
|------|----------|
| Highlight Cells | Values >, <, =, between, text contains |
| Top/Bottom Rules | Top 10, Above average, Below average |
| Color Scales | Heatmaps (red-yellow-green) |
| Data Bars | In-cell bar charts |
| Icon Sets | Traffic lights, arrows, ratings |

### Custom Formula Rules
\`\`\`excel
// Highlight entire row if column A > 100
=$A2>100

// Highlight weekends
=WEEKDAY($A2, 2)>5

// Highlight duplicates
=COUNTIF($A$2:$A$100, A2)>1
\`\`\`

### Tips
- Use **Manage Rules** to edit/delete existing rules
- **Stop If True** to prevent rule cascading
- Custom formulas apply to the **first cell** of your selection`;
  }

  // Clean / format / trim
  if (msg.includes('clean') || msg.includes('trim') || msg.includes('whitespace') || msg.includes('format')) {
    return `## Data Cleaning Guide

### Remove Extra Spaces
\`\`\`excel
=TRIM(A2)          // Remove extra spaces
=CLEAN(A2)         // Remove non-printable characters
=TRIM(CLEAN(A2))   // Both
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
=IF(A2="", "DEFAULT", A2)       // Replace empty strings
\`\`\`

### Remove Special Characters
\`\`\`excel
=SUBSTITUTE(SUBSTITUTE(A2, "-", ""), " ", "")
=REGEXREPLACE(A2, "[^a-zA-Z0-9]", "")  // Excel 365+
\`\`\`

Upload your file and use the **Tools** panel to apply these with one click!`;
  }

  // COPILOT function
  if (msg.includes('copilot') || msg.includes('ai function')) {
    return `## COPILOT() Formula Function

Use the AI-powered COPILOT function directly in your spreadsheet:

### Syntax
\`\`\`excel
=COPILOT("instruction", range_or_cell)
\`\`\`

### Examples
\`\`\`excel
// Extract data from text
=COPILOT("Extract company name", B12)

// Categorize values
=COPILOT("Categorize as High/Medium/Low", A2:A100)

// Generate formulas
=COPILOT("Create aging buckets", C2:C500)

// Detect patterns
=COPILOT("Find anomalies in", D:D)
\`\`\`

### How It Works
1. Type \`=COPILOT(\` in any cell
2. Describe what you want in quotes
3. Reference the cell or range to analyze
4. Press Enter — AI processes and returns results

Upload data and try it in the formula bar above the grid!`;
  }

  // Default - smart response
  return getSmartDefaultResponse(msg);
}

function getSmartDefaultResponse(msg: string): string {
  // Try to be helpful even for unrecognized queries
  const topics: { keywords: string[]; response: string }[] = [
    {
      keywords: ['excel', 'spreadsheet', 'sheet', 'workbook', 'worksheet'],
      response: `## Excel Tips

Here are some things I can help with:

- **Formulas**: Ask about any function (VLOOKUP, IF, SUMIF, INDEX/MATCH, etc.)
- **Data Cleaning**: Trim, standardize, handle missing values
- **Analysis**: Find duplicates, detect anomalies, summarize data
- **Techniques**: Pivot tables, conditional formatting, charts

**Try asking:** "How does XLOOKUP work?" or "How to clean messy data?"

*Upload a file to unlock personalized analysis for your data.*`,
    },
    {
      keywords: ['thank', 'thanks', 'great', 'awesome', 'perfect', 'good job', 'nice'],
      response: `You're welcome! I'm here whenever you need help with your data. Feel free to ask about formulas, cleaning techniques, or upload a file for personalized analysis.`,
    },
    {
      keywords: ['error', 'bug', 'not working', 'broken', 'wrong', 'issue', 'problem'],
      response: `## Troubleshooting Help

I'd be happy to help troubleshoot. Here are common Excel errors:

| Error | Cause | Fix |
|-------|-------|-----|
| #VALUE! | Wrong data type | Check formula inputs |
| #REF! | Deleted reference | Fix cell references |
| #N/A | Not found | Check VLOOKUP/XLOOKUP range |
| #DIV/0! | Division by zero | Use IFERROR wrapper |
| #NAME? | Unknown function | Check function name spelling |
| #SPILL! | Blocked spill range | Clear overlapping cells |

**Wrap formulas in IFERROR:**
\`\`\`excel
=IFERROR(your_formula, "Error: Check input")
\`\`\`

Describe your specific issue and I'll help solve it!`,
    },
    {
      keywords: ['how', 'what', 'why', 'explain', 'tell', 'show', 'teach', 'learn'],
      response: `Great question! I can explain Excel concepts, formulas, and techniques. Try being more specific:

**Formula questions:**
- "How does VLOOKUP work?"
- "Explain INDEX/MATCH"
- "What is SUMIFS?"

**Technique questions:**
- "How to remove duplicates?"
- "How to create a pivot table?"
- "How to do conditional formatting?"

**Data questions:**
- "How to clean messy data?"
- "How to handle missing values?"
- "How to find outliers?"

Or **upload a file** and I'll analyze your actual data!`,
    },
  ];

  for (const topic of topics) {
    if (topic.keywords.some(k => msg.includes(k))) {
      return topic.response;
    }
  }

  return `I understand you're asking about "${msg.slice(0, 50)}${msg.length > 50 ? '...' : ''}". I can help with:

### Formula Help
- Ask about **any Excel function** (VLOOKUP, IF, SUMIF, XLOOKUP, etc.)
- Get **custom formulas** for your data

### Data Operations
- **Clean** — trim, standardize, fix formats
- **Analyze** — summarize, detect anomalies, find duplicates
- **Transform** — split, extract, concatenate text

### Guidance
- **Pivot tables**, **charts**, **conditional formatting**
- **Keyboard shortcuts** and productivity tips

**Try:** "How does XLOOKUP work?" or **upload a file** for personalized analysis.`;
}

function getCOPILOTResponse(stats: StatsInfo, headers: string[]): string {
  const col = headers[0] || 'A';
  const col2 = headers[1] || 'B';
  return `## COPILOT() Function — Active on Your Data

The COPILOT function lets you use AI directly in spreadsheet cells.

### Syntax
\`\`\`excel
=COPILOT("instruction", range_or_cell)
\`\`\`

### Examples with Your Data

\`\`\`excel
// Extract specific information from a column
=COPILOT("Extract company name", ${col}2)

// Categorize values in a range
=COPILOT("Categorize as High/Medium/Low", ${col}2:${col}100)

// Detect patterns or anomalies
=COPILOT("Find anomalies in", ${col2}:${col2})

// Standardize text format
=COPILOT("Standardize to Title Case", ${col}2:${col}100)
\`\`\`

### How to Use
1. Click any cell in the grid
2. Type \`=COPILOT(\` in the formula bar above
3. Write your instruction in quotes
4. Reference the range to analyze
5. Press Enter

### Available Columns
${headers.map(h => `- \`${h}\``).join('\n')}

**Your data has ${stats.totalRows} rows ready for analysis.**`;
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
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(`${mixedCols.length} mixed-type columns: ${mixedCols.map(c => c.name).join(', ')}`);
  const emptyCols = stats.columns.filter(c => c.type === 'empty');
  if (emptyCols.length > 0) issues.push(`${emptyCols.length} empty columns: ${emptyCols.map(c => c.name).join(', ')}`);

  const issueStr = issues.length > 0 ? `**Issues Found:** ${issues.join(', ')}` : '**No critical issues detected.**';

  const numericCols = stats.columns.filter(c => c.type === 'number');
  const textCols = stats.columns.filter(c => c.type === 'string');
  const dateCols = stats.columns.filter(c => c.type === 'date');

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

### Column Type Summary
- **Numeric:** ${numericCols.map(c => `\`${c.name}\``).join(', ') || 'none'}
- **Text:** ${textCols.slice(0, 5).map(c => `\`${c.name}\``).join(', ')}${textCols.length > 5 ? ` +${textCols.length - 5} more` : ''}
- **Date:** ${dateCols.map(c => `\`${c.name}\``).join(', ') || 'none'}

### Recommended Actions
${issues.length > 0 ? issues.map(i => `- Fix: ${i}`).join('\n') : '- Your data looks clean! Consider running analysis or generating formulas.'}

Use the **Tools** tab to apply cleanup operations, or ask me to generate specific formulas.`;
}

function getFormulaResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const realCols = headers.filter(h => !h.startsWith('Column_'));
  const col = realCols[0] || headers[0] || 'A';
  const col2 = realCols[1] || headers[1] || 'B';
  const numCol = stats.columns.find(c => c.type === 'number')?.name || col2;
  const textCol = stats.columns.find(c => c.type === 'string')?.name || col;

  if (msg.includes('lookup') || msg.includes('vlookup') || msg.includes('xlookup')) {
    return `## Lookup Formula — Using Your Data

### XLOOKUP (Recommended)
\`\`\`excel
=XLOOKUP(lookup_value, lookup_array, return_array, "Not Found")

// Find value in ${col} and return from ${col2}:
=XLOOKUP(F2, ${col}:${col}, ${col2}:${col2}, "Not Found")
\`\`\`

### VLOOKUP (Classic)
\`\`\`excel
=VLOOKUP(F2, ${col}:${col2}, 2, FALSE)
\`\`\`

### INDEX/MATCH (Most Flexible)
\`\`\`excel
=INDEX(${col2}:${col2}, MATCH(F2, ${col}:${col}, 0))
\`\`\`

### Available Columns for Lookups
${headers.map(h => `- \`${h}\` (${stats.columns.find(c => c.name === h)?.type || 'unknown'})`).join('\n')}`;
  }

  if (msg.includes('if(') || msg.includes('conditional') || msg.includes('categoriz') || msg.includes('classify') || msg.includes('ifs')) {
    return `## Conditional Formula — Using Your Data

### Categorize ${numCol}
\`\`\`excel
=IF(${numCol}2>100, "High", IF(${numCol}2>50, "Medium", "Low"))

// Or using IFS (Excel 365+):
=IFS(${numCol}2>100, "High", ${numCol}2>50, "Medium", TRUE, "Low")
\`\`\`

### IFERROR Wrapper
\`\`\`excel
=IFERROR(${numCol}2/${numCol}3, 0)
\`\`\`

### SWITCH for Categories
\`\`\`excel
=SWITCH(${textCol}2, "Category1", "Group A", "Category2", "Group B", "Other")
\`\`\`

**Numeric column:** \`${numCol}\` | **Text column:** \`${textCol}\``;
  }

  if (msg.includes('sumif') || msg.includes('sum') || msg.includes('total') || msg.includes('aggregate') || msg.includes('countif') || msg.includes('averageif')) {
    return `## Aggregation Formulas — Using Your Data

### SUMIF / SUMIFS
\`\`\`excel
// Sum ${numCol} where ${textCol} matches:
=SUMIFS(${numCol}:${numCol}, ${textCol}:${textCol}, "criteria")
\`\`\`

### COUNTIF / COUNTIFS
\`\`\`excel
=COUNTIF(${textCol}:${textCol}, "criteria")
=COUNTIFS(${textCol}:${textCol}, "cat1", ${col}:${col}, ">100")
\`\`\`

### AVERAGEIF
\`\`\`excel
=AVERAGEIF(${textCol}:${textCol}, ">0", ${numCol}:${numCol})
\`\`\`

### Quick Totals
\`\`\`excel
=SUM(${numCol}:${numCol})        // Grand total
=COUNTA(${textCol}:${textCol})    // Non-blank count
=AVERAGE(${numCol}:${numCol})      // Overall average
=MAX(${numCol}:${numCol})          // Maximum
=MIN(${numCol}:${numCol})          // Minimum
\`\`\`

**Available columns:** ${headers.join(', ')}`;
  }

  // Generic formula request
  return `## Formula Helper — Your Data

I can generate custom formulas for your ${stats.totalRows}-row dataset.

### Available Columns
| Column | Type | Unique Values |
|--------|------|---------------|
${stats.columns.map(c => `| \`${c.name}\` | ${c.type} | ${c.unique} |`).join('\n')}

### Try Asking
- **"Generate an XLOOKUP formula"** — Custom lookup
- **"Write a nested IF formula"** — Categorization
- **"Create SUMIF formulas"** — Conditional totals
- **"Write text extraction formula"** — Parse/clean text
- **"Add date calculation"** — Date math

Or use \`=COPILOT(\"instruction", range)\` in the formula bar!`;
}

function getCleanupResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const colsWithNulls = stats.columns.filter(c => c.nullCount > 0);
  const textCols = stats.columns.filter(c => c.type === 'string');
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  const nullInfo = colsWithNulls.length > 0
    ? `\n\n**Columns with missing values:** ${colsWithNulls.map(c => `\`${c.name}\` (${c.nullCount} nulls)`).join(', ')}`
    : '\n\n**No missing values detected.**';

  return `## Data Cleanup Recommendations

Based on analysis of your ${stats.totalRows} rows:

### 1. Text Standardization${textCols.length > 0 ? `\nColumns to clean: ${textCols.slice(0, 5).map(c => `\`${c.name}\``).join(', ')}` : ''}
\`\`\`excel
=TRIM(A2)           // Remove extra whitespace
=PROPER(A2)          // Title Case
=CLEAN(A2)           // Remove non-printable characters
=SUBSTITUTE(A2, "old", "new")  // Replace text
\`\`\`

### 2. Missing Value Handling${nullInfo}

- **Remove rows** with null values (use when missing data is <5%)
- **Fill forward** — propagate last valid value
- **Fill with default** — set a specific value for blanks
- **Statistical fill** — use mean/median for numeric columns

### 3. Use the Tools Panel

Click the **Tools** tab in the sidebar to apply these operations with one click:
- Trim whitespace, uppercase/lowercase, title case
- Fill blanks (mean, median, zero, forward)
- Remove duplicates and empty rows
${mixedCols.length > 0 ? `\n### 4. Mixed-Type Columns\nThese columns have inconsistent data types and need attention:\n${mixedCols.map(c => `- \`${c.name}\``).join('\n')}` : ''}

**Available columns:** ${headers.join(', ')}`;
}

function getDuplicateResponse(stats: StatsInfo, headers: string[]): string {
  if (stats.duplicateRows === 0) {
    return `## No Duplicates Found

Your dataset has **${stats.totalRows}** fully unique rows. No deduplication needed.

### Verification Formula
\`\`\`excel
=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")
\`\`\`

You can paste this in a helper column to verify uniqueness at any time.`;
  }

  return `## Duplicate Analysis

**${stats.duplicateRows} duplicate rows** detected out of ${stats.totalRows} total rows (${((stats.duplicateRows / stats.totalRows) * 100).toFixed(1)}%).

### Quick Removal Options

**Option 1: Built-in Tool**
Data > Remove Duplicates

**Option 2: UNIQUE Formula (Excel 365+)**
\`\`\`excel
=UNIQUE(A2:${String.fromCharCode(65 + Math.min(headers.length - 1, 25))}${stats.totalRows + 1})
\`\`\`

**Option 3: Flag Duplicates**
\`\`\`excel
=IF(COUNTIF($A$2:A2, A2)>1, "DUPLICATE", "UNIQUE")
\`\`\`

**Option 4: Use Tools Tab**
Click "Remove Duplicates" in the Tools panel for one-click removal.

### Impact
- Removing ${stats.duplicateRows} duplicates will leave **${stats.totalRows - stats.duplicateRows} rows**`;
}

function getAnomalyResponse(stats: StatsInfo, headers: string[]): string {
  const numericCols = stats.columns.filter(c => c.type === 'number');
  const textCols = stats.columns.filter(c => c.type === 'string');
  const issues: string[] = [];

  if (stats.duplicateRows > 0) issues.push(`**${stats.duplicateRows} duplicate rows**`);
  if (stats.missingCells > 0) issues.push(`**${stats.missingCells} missing cells** (${((stats.missingCells / stats.totalCells) * 100).toFixed(1)}%)`);
  const mixedCols = stats.columns.filter(c => c.type === 'mixed');
  if (mixedCols.length > 0) issues.push(`**${mixedCols.length} mixed-type columns**: ${mixedCols.map(c => c.name).join(', ')}`);
  const emptyCols = stats.columns.filter(c => c.type === 'empty');
  if (emptyCols.length > 0) issues.push(`**${emptyCols.length} empty columns**: ${emptyCols.map(c => c.name).join(', ')}`);
  const highNullCols = stats.columns.filter(c => (c.nullCount / stats.totalRows) > 0.5);
  if (highNullCols.length > 0) issues.push(`**${highNullCols.length} columns >50% null**: ${highNullCols.map(c => `\`${c.name}\` (${((c.nullCount / stats.totalRows) * 100).toFixed(0)}%)`).join(', ')}`);

  return `## Anomaly Detection Report

### Data Quality Issues${issues.length > 0 ? '\n' + issues.map(i => `- ${i}`).join('\n') : '\n- No critical issues detected'}

### Statistical Outlier Detection

For numeric columns, flag values beyond 2 standard deviations:

${numericCols.length > 0 ? numericCols.slice(0, 3).map(c => `\n**${c.name}:**
\`\`\`excel
=IF(ABS(${c.name}2-AVERAGE(${c.name}:${c.name}))>2*STDEV(${c.name}:${c.name}), "OUTLIER", "OK")
\`\`\``).join('\n') : '_No numeric columns found for outlier detection._'}

### IQR Method (More Robust)
\`\`\`excel
=IF(OR(A2<QUARTILE(A:A,1)-1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1)), A2>QUARTILE(A:A,3)+1.5*(QUARTILE(A:A,3)-QUARTILE(A:A,1))), "OUTLIER", "OK")
\`\`\`

### Text Quality Checks

${textCols.length > 0 ? `Columns to check: ${textCols.slice(0, 5).map(c => `\`${c.name}\``).join(', ')}\n- Inconsistent casing (mix of UPPER/lower/Title)\n- Leading/trailing whitespace\n- Special characters or encoding issues\n- Near-duplicates (e.g., "NYC" vs "New York")` : '_No text columns found._'}

### Next Steps
- Apply the outlier formula to a helper column
- Use **Tools > Remove Empty Rows** to clean blanks
- Use **Tools > Trim Whitespace** for text cleanup`;
}

function getDateResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const dateCols = stats.columns.filter(c => c.type === 'date');
  const found = dateCols.length > 0 ? dateCols.map(c => `\`${c.name}\``).join(', ') : 'none detected';

  return `## Date Handling

### Date Columns: ${found}

### Standardize Formats
\`\`\`excel
=DATEVALUE(A2)                    // Text to date
=TEXT(A2, "YYYY-MM-DD")          // Standard format
=TEXT(A2, "MM/DD/YYYY")          // US format
=TEXT(A2, "DD-MMM-YYYY")          // Compact format
\`\`\`

### Date Calculations
\`\`\`excel
=B2-A2                          // Days between
=EDATE(A2, 3)                   // +3 months
=EOMONTH(A2, 0)                 // End of month
=NETWORKDAYS(A2, B2)            // Business days
=YEARFRAC(A2, B2)               // Year fraction
\`\`\`

### Extract Components
\`\`\`excel
=YEAR(A2)          // Year
=MONTH(A2)         // Month (1-12)
=DAY(A2)           // Day (1-31)
=TEXT(A2, "MMMM")  // Month name
=WEEKDAY(A2)       // Day of week
\`\`\`

Use the **Tools** tab to apply date standardization.`;
}

function getTextResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  const colList = textCols.length > 0 ? textCols.map(c => `\`${c.name}\``).join(', ') : headers.slice(0, 3).map(h => `\`${h}\``).join(', ');

  return `## Text Manipulation — Your Data

### Text Columns: ${colList}

### Extracting
\`\`\`excel
=LEFT(A2, 5)              // First 5 characters
=RIGHT(A2, 4)             // Last 4 characters
=MID(A2, 3, 5)            // 5 chars from position 3
=FIND("@", A2)            // Position of character
=TEXTBEFORE(A2, " ")      // Before delimiter
=TEXTAFTER(A2, "@")       // After delimiter
\`\`\`

### Splitting (Excel 365+)
\`\`\`excel
=TEXTSPLIT(A2, " ")        // Split by space
=TEXTSPLIT(A2, ",")        // Split by comma
\`\`\`

### Combining
\`\`\`excel
=A2 & " " & B2                    // Simple concat
=TEXTJOIN(", ", TRUE, A2:D2)     // Join with delimiter
\`\`\`

### Cleaning
\`\`\`excel
=TRIM(CLEAN(A2))                  // Clean + trim
=SUBSTITUTE(A2, "old", "new")    // Replace
=PROPER(A2)                       // Title Case
\`\`\`

Use **Tools > Trim/Uppercase/Lowercase/Title Case** for one-click application.`;
}

function getPivotResponse(stats: StatsInfo, headers: string[]): string {
  const textCols = stats.columns.filter(c => c.type === 'string');
  const numCols = stats.columns.filter(c => c.type === 'number');

  return `## Pivot Table Recommendations

Based on your ${stats.totalCols} columns:

### Suggested Structure
${textCols.length > 0 ? `**Rows:** ${textCols.slice(0, 2).map(c => `\`${c.name}\``).join(', ')}` : '**Rows:** Select a text column'}
${numCols.length > 0 ? `**Values:** ${numCols.slice(0, 3).map(c => `\`${c.name}\` (Sum/Average)`).join(', ')}` : '**Values:** Select a numeric column'}

### Steps
1. Select your data (A1:${String.fromCharCode(65 + Math.min(headers.length - 1, 25))}${stats.totalRows + 1})
2. **Insert > PivotTable**
3. Drag fields to the areas above
4. Right-click values > **Summarize by** to change aggregation

### Tips
- Use **Slicers** for interactive filtering
- **Group dates** by month/quarter/year
- **Refresh** after data changes
- Use **Calculated Fields** for custom metrics`;
}

function getChartResponse(stats: StatsInfo, headers: string[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  const dateCols = stats.columns.filter(c => c.type === 'date');
  const textCols = stats.columns.filter(c => c.type === 'string');

  return `## Chart Recommendations

Based on your data:

### Best Chart Types
${dateCols.length > 0 && numCols.length > 0 ? `- **Line Chart**: ${dateCols[0].name} (x-axis) vs ${numCols[0].name} (y-axis) — Trends over time` : ''}
${textCols.length > 0 && numCols.length > 0 ? `- **Bar/Column Chart**: ${textCols[0].name} (categories) vs ${numCols[0].name} (values) — Comparisons` : ''}
${numCols.length >= 2 ? `- **Scatter Plot**: ${numCols[0].name} vs ${numCols[1].name} — Correlation` : ''}
${textCols.length > 0 ? `- **Pie Chart**: ${textCols[0].name} value counts — Proportions` : ''}

### How to Create
1. Select your data
2. **Insert > Charts** > Choose type
3. **Chart Design** tab to customize

### Quick Chart
\`\`\`excel
// Alt + F1 = instant chart
// F11 = chart on new sheet
\`\`\`

**Columns:** ${headers.join(', ')}`;
}

function getColumnResponse(msg: string, stats: StatsInfo, headers: string[]): string {
  // Try to find which column the user is asking about
  const mentionedCol = headers.find(h => msg.includes(h.toLowerCase()));
  
  if (mentionedCol) {
    const colStats = stats.columns.find(c => c.name === mentionedCol);
    if (colStats) {
      return `## Column Analysis: \`${mentionedCol}\`

| Property | Value |
|----------|-------|
| **Type** | ${colStats.type} |
| **Filled** | ${colStats.nonNull} / ${stats.totalRows} (${((colStats.nonNull / stats.totalRows) * 100).toFixed(1)}%) |
| **Missing** | ${colStats.nullCount} |
| **Unique** | ${colStats.unique} |
| **Uniqueness** | ${((colStats.unique / Math.max(colStats.nonNull, 1)) * 100).toFixed(1)}% |

${colStats.sampleValues.length > 0 ? `### Sample Values\n${colStats.sampleValues.slice(0, 5).map(v => `- \`${v}\``).join('\n')}` : ''}

### Suggested Actions
${colStats.nullCount > 0 ? `- Handle ${colStats.nullCount} missing values\n` : ''}${colStats.type === 'mixed' ? '- Standardize data types in this column\n' : ''}${colStats.type === 'string' ? '- Consider trimming whitespace and standardizing case\n' : ''}${colStats.type === 'number' ? '- Check for outliers using IQR method\n' : ''}`;
    }
  }

  return `## Column Overview

Your dataset has ${stats.totalCols} columns:

| Column | Type | Filled | Unique |
|--------|------|--------|--------|
${stats.columns.map(c => `| \`${c.name}\` | ${c.type} | ${c.nonNull}/${stats.totalRows} | ${c.unique} |`).join('\n')}

Ask about a specific column: "Tell me about \`${headers[0]}\`"`;
}

function getScenarioResponse(stats: StatsInfo, headers: string[]): string {
  const numCols = stats.columns.filter(c => c.type === 'number');
  const col = numCols[0]?.name || headers[0];

  return `## Scenario Analysis

### Current Data Snapshot
- **${stats.totalRows} rows** of data
- **${numCols.length} numeric columns** available for analysis

### What-If Formulas
\`\`\`excel
// Apply a growth rate to ${col}
=${col}2 * 1.10    // +10% growth
=${col}2 * 0.95    // -5% decline
\`\`\`

### Trend Projection
\`\`\`excel
// Linear trend (last N values)
=FORECAST(next_period, known_ys, known_xs)
=TREND(known_ys, known_xs, new_xs)
\`\`\`

### Scenario Table Structure
| Scenario | Formula |
|----------|---------|
| Best Case | \`=\${col}\` * 1.20 |
| Expected | \`=\${col}\` * 1.08 |
| Worst Case | \`=\${col}\` * 0.90 |

Use the formula bar with \`=COPILOT(\"Project growth for \${col}\", \${col}:\${col}\`)\` for AI-powered scenarios.`;
}

function getCompareResponse(stats: StatsInfo, headers: string[]): string {
  if (headers.length < 2) {
    return `## Column Comparison

You need at least 2 columns to compare. Currently you only have: ${headers.join(', ')}`;
  }

  const col1 = headers[0];
  const col2 = headers[1];

  return `## Column Comparison: \`${col1}\` vs \`${col2}\`

### Comparison Formulas
\`\`\`excel
// Count where both match
=COUNTIFS(${col1}:${col1}, A2, ${col2}:${col2}, B2)

// Find differences
=IF(${col1}2<>${col2}2, "DIFFERENT", "SAME")

// Correlation coefficient
=CORREL(${col1}:${col1}, ${col2}:${col2})
\`\`\`

### All Columns
${headers.map(h => `- \`${h}\` (${stats.columns.find(c => c.name === h)?.type || 'unknown'})`).join('\n')}

Ask me to compare specific columns by name!`;
}

function getDefaultResponse(stats: StatsInfo, headers: string[]): string {
  return `I can help you work with your **${stats.totalRows}-row** dataset. Here are your options:

| Command | What It Does |
|---------|--------------|
| **"Summarize my data"** | Full overview with quality metrics |
| **"Generate a VLOOKUP"** | Custom lookup formulas |
| **"Clean the data"** | Personalized cleanup plan |
| **"Find duplicates"** | Analyze duplicate rows |
| **"Detect anomalies"** | Find outliers and issues |
| **"Tell me about [column]"** | Deep column analysis |
| **"Scenario analysis"** | What-if projections |
| **"Create a pivot table"** | Pivot recommendations |
| **"Compare columns"** | Cross-column analysis |

**Your columns:** ${headers.map(h => `\`${h}\``).join(', ')}

Or type \`=COPILOT(\"your instruction\", range)\` in the formula bar for AI-powered cell operations.`;
}
