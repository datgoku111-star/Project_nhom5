import type { OccupancyPoint, RevenuePoint, TopService } from "@/lib/report-utils";

type ReportCsvData = {
  revenue: RevenuePoint[];
  occupancy: OccupancyPoint[];
  services: TopService[];
};

function escapeCsvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function createReportCsv(data: ReportCsvData): string {
  const rows: Array<Array<string | number>> = [
    ["Loại dữ liệu", "Ngày/Tên", "Phương thức/Danh mục", "Số lượng/Tỷ lệ", "Doanh thu (VND)"],
    ...data.revenue.map((point) => [
      "Doanh thu",
      point.date,
      "Tổng cộng",
      "",
      point.total,
    ]),
    ...data.revenue.flatMap((point) =>
      (["CASH", "CARD", "TRANSFER", "MOMO", "VNPAY"] as const).map((method) => [
        "Doanh thu theo phương thức",
        point.date,
        method,
        "",
        point[method],
      ])
    ),
    ...data.occupancy.map((point) => [
      "Công suất phòng",
      point.date,
      "Phòng đang sử dụng",
      point.occupied_rooms,
      `${point.occupancy_rate}%`,
    ]),
    ...data.services.map((service) => [
      "Dịch vụ được đặt",
      service.name,
      service.category,
      service.quantity,
      "",
    ]),
  ];

  return `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}`;
}
