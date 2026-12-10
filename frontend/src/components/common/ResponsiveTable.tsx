import type { ReactNode } from 'react';
import { Table, TableBody, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components';

export default function ResponsiveTable({ label, headers, children }: { label: string; headers: string[]; children: ReactNode }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {headers.map((header) => <TableHeaderCell key={header} scope="col">{header}</TableHeaderCell>)}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}
