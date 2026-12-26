const COLUMNS = [
  ['Company', (a) => a.company],
  ['Role', (a) => a.role],
  ['Status', (a) => a.status],
  ['Job type', (a) => a.jobType],
  ['Work mode', (a) => a.workMode],
  ['Location', (a) => a.location],
  ['Source', (a) => a.source],
  ['Applied on', (a) => a.appliedOn],
  ['Next follow-up', (a) => a.nextFollowUpOn],
  ['Minimum pay', (a) => a.compensation?.min],
  ['Maximum pay', (a) => a.compensation?.max],
  ['Currency', (a) => a.compensation?.currency],
  ['Link', (a) => a.jobUrl],
  ['Notes', (a) => a.notes],
];

// Spreadsheets run a cell that starts like a formula, so such text is prefixed with a quote mark.
function cell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(applications) {
  const rows = [
    COLUMNS.map(([heading]) => cell(heading)),
    ...applications.map((application) => COLUMNS.map(([, read]) => cell(read(application)))),
  ];
  return rows.map((row) => row.join(',')).join('\r\n');
}
