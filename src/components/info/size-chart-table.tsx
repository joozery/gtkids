import { Table, Text } from "@radix-ui/themes";
import type { SizeChart } from "@/lib/types";

export function SizeChartTable({ chart, compact = false }: { chart: SizeChart; compact?: boolean }) {
  return (
    <>
      <Table.Root variant="surface" size={compact ? "1" : "2"}>
        <Table.Header>
          <Table.Row>
            {chart.columns.map((c) => (
              <Table.ColumnHeaderCell key={c}>{c}</Table.ColumnHeaderCell>
            ))}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {chart.rows.map((row, i) => (
            <Table.Row key={i}>
              {row.map((cell, j) =>
                j === 0 ? (
                  <Table.RowHeaderCell key={j}>
                    <Text weight="bold" className="brand-text">{cell}</Text>
                  </Table.RowHeaderCell>
                ) : (
                  <Table.Cell key={j}>{cell}</Table.Cell>
                ),
              )}
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      {chart.note && (
        <Text as="p" size="2" color="gray" mt="3">
          * {chart.note}
        </Text>
      )}
    </>
  );
}
