import { label } from '@/lib/format.js';

export default function Options({ values }) {
  return values.map((value) => (
    <option key={value} value={value}>
      {label(value)}
    </option>
  ));
}
