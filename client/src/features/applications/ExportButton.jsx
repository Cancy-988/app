import { Download } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import Button from '@/components/ui/Button.jsx';
import { api, errorMessage, getData } from '@/lib/api.js';
import { toCsv } from '@/lib/csv.js';
import { localToday } from '@/lib/format.js';

// The list endpoint returns at most 50 at a time, so all pages are collected.
async function fetchAll(filters) {
  const items = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const params = { ...filters, page, limit: 50 };
    const data = getData(await api.get('/applications', { params }));
    items.push(...data.items);
    totalPages = data.totalPages;
    page += 1;
  }
  return items;
}

function download(text, filename) {
  // The leading BOM makes Excel read the file as UTF-8, so "₹" and accents survive.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

/** Exports what the current filters match. */
export default function ExportButton({ filters }) {
  const [busy, setBusy] = useState(false);

  const exportCsv = async () => {
    setBusy(true);
    try {
      const items = await fetchAll(filters);
      if (items.length === 0) toast('Nothing to export.');
      else download(toCsv(items), `applications-${localToday()}.csv`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button onClick={exportCsv} loading={busy}>
      {!busy && <Download size={14} aria-hidden="true" />}
      Export CSV
    </Button>
  );
}
