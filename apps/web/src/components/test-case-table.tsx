import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef
} from "@tanstack/react-table";
import { type TestCase } from "@tcm/contracts";
import { ArrowUpDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "./ui/field";

const statusStyles: Record<TestCase["status"], string> = {
  draft: "bg-muted text-muted-foreground",
  ready: "bg-[#e6f4ef] text-primary",
  blocked: "bg-[#fff4e5] text-warning",
  passed: "bg-[#e9f7e9] text-[#2f6f3e]",
  failed: "bg-[#fdecec] text-danger"
};

export function TestCaseTable({ testCases }: { testCases: TestCase[] }) {
  const [globalFilter, setGlobalFilter] = useState("");

  const columns = useMemo<ColumnDef<TestCase>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ID"
      },
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.title}</p>
            <p className="text-xs text-muted-foreground">{row.original.tags.join(", ") || "No tags"}</p>
          </div>
        )
      },
      {
        accessorKey: "module",
        header: "Module"
      },
      {
        accessorKey: "priority",
        header: ({ column }) => (
          <button className="inline-flex items-center gap-1" onClick={() => column.toggleSorting()}>
            Priority
            <ArrowUpDown size={14} />
          </button>
        )
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <span className={`rounded px-2 py-1 text-xs font-medium ${statusStyles[row.original.status]}`}>
            {row.original.status}
          </span>
        )
      },
      {
        accessorKey: "owner",
        header: "Owner"
      }
    ],
    []
  );

  const table = useReactTable({
    data: testCases,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel()
  });

  return (
    <div className="grid gap-3">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 text-muted-foreground" size={18} />
        <Input
          className="w-full pl-10"
          placeholder="Search test cases"
          value={globalFilter}
          onChange={(event) => setGlobalFilter(event.target.value)}
        />
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th className="px-4 py-3 font-semibold" key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr className="border-t border-border" key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td className="px-4 py-3 align-top" key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
