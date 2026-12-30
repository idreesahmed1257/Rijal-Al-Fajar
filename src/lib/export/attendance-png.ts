import { APP_CONFIG } from "@/config/app";
import { downloadBlob } from "@/lib/export/download";
import {
  formatDateKeyLong,
  WEEKDAY_SINGLE_LABELS,
} from "@/lib/dates/timezone";
import { getStreakOnDay, MIN_STREAK_DAYS } from "@/services/attendance-stats";
import type {
  DailyAttendanceResponse,
  MonthlyAttendanceResponse,
  WeeklyAttendanceResponse,
} from "@/services/attendance.service";

const COLORS = {
  bg: "#F8F7F2",
  surface: "#FFFFFF",
  surfaceSubtle: "#F2F0E8",
  border: "#E2DFD5",
  brand: "#14532D",
  brandDark: "#0B3D2E",
  sage: "#A7BFA8",
  gold: "#C5A15A",
  goldBg: "#F6EFE0",
  ink: "#1F2933",
  muted: "#667085",
  present: "#15803D",
  presentBg: "#DCFCE7",
  absent: "#DC2626",
  absentBg: "#FEE2E2",
  white: "#FFFFFF",
};

const FONT_FAMILY =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function drawLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): Promise<void> {
  const logo = new Image();
  logo.src = "/icons/icon-192.png";
  try {
    await logo.decode();
  } catch {
    // A missing logo should not stop the report from being shared.
    return;
  }
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, size * 0.24);
  ctx.clip();
  ctx.drawImage(logo, x, y, size, size);
  ctx.restore();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

/** The Lucide flame, on a 24 by 24 grid. */
const FLAME_PATH =
  "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z";

/**
 * Draws the name in the current font and color with the streak badge beside
 * it. The badge is part of maxWidth, so a long name is cut and not the badge.
 */
function drawNameWithStreak(
  ctx: CanvasRenderingContext2D,
  name: string,
  streak: number,
  x: number,
  baseline: number,
  maxWidth: number,
  badgeHeight: number
): void {
  if (streak < MIN_STREAK_DAYS) {
    ctx.fillText(truncateText(ctx, name, maxWidth), x, baseline);
    return;
  }

  const label = String(streak);
  const labelFont = `700 ${Math.round(badgeHeight * 0.6)}px ${FONT_FAMILY}`;
  const flameSize = badgeHeight * 0.64;
  const inset = badgeHeight * 0.32;
  const gap = badgeHeight * 0.14;

  ctx.save();
  ctx.font = labelFont;
  const badgeWidth =
    inset * 2 + flameSize + gap + ctx.measureText(label).width;
  ctx.restore();

  const shownName = truncateText(ctx, name, maxWidth - badgeWidth - 10);
  ctx.fillText(shownName, x, baseline);
  const badgeX = x + ctx.measureText(shownName).width + 10;
  const centerY = baseline - badgeHeight * 0.26;

  ctx.save();
  drawRoundedRect(
    ctx,
    badgeX,
    centerY - badgeHeight / 2,
    badgeWidth,
    badgeHeight,
    badgeHeight / 2
  );
  ctx.fillStyle = COLORS.goldBg;
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = COLORS.ink;
  ctx.font = labelFont;
  ctx.textBaseline = "middle";
  ctx.fillText(label, badgeX + inset + flameSize + gap, centerY + 1);

  ctx.translate(badgeX + inset, centerY - flameSize / 2);
  ctx.scale(flameSize / 24, flameSize / 24);
  ctx.fillStyle = COLORS.gold;
  ctx.fill(new Path2D(FLAME_PATH));
  ctx.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Could not generate PNG image."));
      }
    }, "image/png");
  });
}

export async function renderDailyAttendancePng(
  data: DailyAttendanceResponse
): Promise<Blob> {
  const width = 1080;
  const padding = 48;
  const headerHeight = 168;
  const statsHeight = 124;
  const rowHeight = 88;
  const footerHeight = 76;
  const rows = data.rows.filter((row) => row.status === "present");
  const sectionHeaderHeight = 52;
  const listHeight =
    sectionHeaderHeight + Math.max(1, rows.length) * rowHeight + 16;
  const height =
    padding +
    headerHeight +
    28 +
    statsHeight +
    28 +
    listHeight +
    footerHeight +
    padding;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not supported in this browser.");
  }
  ctx.scale(scale, scale);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const cardWidth = width - padding * 2;
  let y = padding;

  drawRoundedRect(ctx, padding, y, cardWidth, headerHeight, 24);
  ctx.fillStyle = COLORS.brandDark;
  ctx.fill();

  await drawLogo(ctx, padding + 32, y + 40, 84);

  ctx.fillStyle = COLORS.sage;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText(APP_CONFIG.name.toUpperCase(), padding + 140, y + 66);

  ctx.fillStyle = COLORS.white;
  ctx.font = `700 38px ${FONT_FAMILY}`;
  ctx.fillText(formatDateKeyLong(data.dateKey), padding + 140, y + 114);

  drawRoundedRect(ctx, padding + cardWidth - 224, y + 58, 192, 52, 26);
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 20px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.fillText("DAILY REPORT", padding + cardWidth - 128, y + 91);
  ctx.textAlign = "left";

  y += headerHeight + 28;

  const statItems = [
    { label: "ACTIVE", value: String(data.counts.total), color: COLORS.ink },
    { label: "PRESENT", value: String(data.counts.present), color: COLORS.present },
    { label: "ABSENT", value: String(data.counts.absent), color: COLORS.absent },
  ];
  const statGap = 18;
  const statWidth = (cardWidth - statGap * 2) / 3;

  statItems.forEach((item, index) => {
    const sx = padding + index * (statWidth + statGap);
    drawRoundedRect(ctx, sx, y, statWidth, statsHeight, 18);
    ctx.fillStyle = COLORS.surface;
    ctx.fill();
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 18px ${FONT_FAMILY}`;
    ctx.fillText(item.label, sx + 22, y + 42);

    ctx.fillStyle = item.color;
    ctx.font = `700 44px ${FONT_FAMILY}`;
    ctx.fillText(item.value, sx + 22, y + 96);
  });

  y += statsHeight + 28;

  drawRoundedRect(ctx, padding, y, cardWidth, listHeight, 22);
  ctx.fillStyle = COLORS.surface;
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = COLORS.present;
  ctx.font = `700 20px ${FONT_FAMILY}`;
  ctx.fillText(
    `PRESENT STUDENTS (${rows.length})`,
    padding + 28,
    y + 36
  );

  ctx.beginPath();
  ctx.moveTo(padding + 28, y + sectionHeaderHeight);
  ctx.lineTo(padding + cardWidth - 28, y + sectionHeaderHeight);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const rowsStartY = y + sectionHeaderHeight;

  if (rows.length === 0) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 25px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "No students marked Present for this date.",
      width / 2,
      rowsStartY + 54
    );
    ctx.textAlign = "left";
  } else {
    rows.forEach((row, index) => {
      const ry = rowsStartY + 8 + index * rowHeight;
      if (index > 0) {
        ctx.beginPath();
        ctx.moveTo(padding + 28, ry);
        ctx.lineTo(padding + cardWidth - 28, ry);
        ctx.strokeStyle = COLORS.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = `600 22px ${FONT_FAMILY}`;
      ctx.fillText(
        `${index + 1}.`,
        padding + 28,
        row.studentAddress ? ry + 39 : ry + 51
      );

      ctx.fillStyle = COLORS.ink;
      ctx.font = `600 26px ${FONT_FAMILY}`;
      const displayName = row.studentIsActive
        ? row.studentName
        : `${row.studentName} (Inactive)`;
      drawNameWithStreak(
        ctx,
        displayName,
        getStreakOnDay(row),
        padding + 76,
        row.studentAddress ? ry + 39 : ry + 51,
        cardWidth - 300,
        32
      );

      if (row.studentAddress) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = `500 19px ${FONT_FAMILY}`;
        ctx.fillText(
          truncateText(ctx, row.studentAddress, cardWidth - 300),
          padding + 76,
          ry + 68
        );
      }

      const badgeW = 166;
      const badgeH = 44;
      const bx = padding + cardWidth - badgeW - 28;
      const by = ry + (rowHeight - badgeH) / 2;

      drawRoundedRect(ctx, bx, by, badgeW, badgeH, 22);
      ctx.fillStyle = COLORS.presentBg;
      ctx.fill();
      ctx.fillStyle = COLORS.present;

      ctx.font = `700 21px ${FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.fillText("✓ Present", bx + badgeW / 2, by + 29);
      ctx.textAlign = "left";
    });
  }

  y += listHeight + 24;
  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 20px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.fillText(
    `${APP_CONFIG.name}  ·  ${data.dateKey}  ·  Asia/Karachi`,
    width / 2,
    y + 24
  );
  ctx.textAlign = "left";

  return canvasToBlob(canvas);
}

export async function renderWeeklyAttendancePng(
  data: WeeklyAttendanceResponse
): Promise<Blob> {
  const width = 1080;
  const padding = 48;
  const headerHeight = 168;
  const statsHeight = 112;
  const rowHeight = 108;
  const footerHeight = 76;
  const students = data.stats.students;
  const listHeight = Math.max(1, students.length) * rowHeight + 24;
  const height =
    padding +
    headerHeight +
    24 +
    statsHeight +
    24 +
    listHeight +
    footerHeight +
    padding;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not supported in this browser.");
  }
  ctx.scale(scale, scale);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const cardWidth = width - padding * 2;
  let y = padding;

  drawRoundedRect(ctx, padding, y, cardWidth, headerHeight, 24);
  ctx.fillStyle = COLORS.brandDark;
  ctx.fill();

  await drawLogo(ctx, padding + 32, y + 40, 84);

  ctx.fillStyle = COLORS.sage;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText(`${APP_CONFIG.name.toUpperCase()} · WEEKLY`, padding + 140, y + 66);

  ctx.fillStyle = COLORS.white;
  ctx.font = `700 36px ${FONT_FAMILY}`;
  ctx.fillText(data.weekRangeLabel, padding + 140, y + 114);

  const rateText =
    data.stats.groupPercentage !== null
      ? `${data.stats.groupPercentage}%`
      : "—";
  ctx.textAlign = "right";
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 44px ${FONT_FAMILY}`;
  ctx.fillText(rateText, padding + cardWidth - 32, y + 92);
  ctx.fillStyle = COLORS.sage;
  ctx.font = `600 18px ${FONT_FAMILY}`;
  ctx.fillText("WEEKLY RATE", padding + cardWidth - 32, y + 122);
  ctx.textAlign = "left";

  y += headerHeight + 24;

  const summaryItems = [
    { label: "PRESENT", value: String(data.stats.totalPresent), color: COLORS.present },
    { label: "ABSENT", value: String(data.stats.totalAbsent), color: COLORS.absent },
  ];
  const statGap = 18;
  const statWidth = (cardWidth - statGap) / 2;

  summaryItems.forEach((item, index) => {
    const sx = padding + index * (statWidth + statGap);
    drawRoundedRect(ctx, sx, y, statWidth, statsHeight, 18);
    ctx.fillStyle = COLORS.surface;
    ctx.fill();
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 18px ${FONT_FAMILY}`;
    ctx.fillText(item.label, sx + 24, y + 38);

    ctx.fillStyle = item.color;
    ctx.font = `700 40px ${FONT_FAMILY}`;
    ctx.fillText(item.value, sx + 24, y + 88);
  });

  y += statsHeight + 24;

  drawRoundedRect(ctx, padding, y, cardWidth, listHeight, 22);
  ctx.fillStyle = COLORS.surface;
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (students.length === 0) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 26px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.fillText("No students to display for this week.", width / 2, y + 66);
    ctx.textAlign = "left";
  } else {
    students.forEach((student, index) => {
      const ry = y + 12 + index * rowHeight;
      if (index > 0) {
        ctx.beginPath();
        ctx.moveTo(padding + 28, ry);
        ctx.lineTo(padding + cardWidth - 28, ry);
        ctx.strokeStyle = COLORS.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = COLORS.ink;
      ctx.font = `700 24px ${FONT_FAMILY}`;
      drawNameWithStreak(
        ctx,
        student.name,
        student.streak,
        padding + 28,
        student.address ? ry + 34 : ry + 42,
        376,
        30
      );

      if (student.address) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = `600 18px ${FONT_FAMILY}`;
        ctx.fillText(
          truncateText(ctx, student.address, 360),
          padding + 28,
          ry + 61
        );
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = `600 18px ${FONT_FAMILY}`;
      ctx.fillText(
        `${student.presentDays}P · ${student.absentDays}A`,
        padding + 28,
        student.address ? ry + 88 : ry + 76
      );

      const pillSize = 52;
      const pillGap = 10;
      const pillsStartX = padding + 420;
      const pillY = ry + (rowHeight - pillSize) / 2;

      student.days.forEach((cell, dayIndex) => {
        const px = pillsStartX + dayIndex * (pillSize + pillGap);
        drawRoundedRect(ctx, px, pillY, pillSize, pillSize, 12);
        if (cell.status === "present") {
          ctx.fillStyle = COLORS.presentBg;
          ctx.fill();
          ctx.fillStyle = COLORS.present;
        } else if (cell.status === "absent") {
          ctx.fillStyle = COLORS.absentBg;
          ctx.fill();
          ctx.fillStyle = COLORS.absent;
        } else {
          ctx.fillStyle = COLORS.surfaceSubtle;
          ctx.fill();
          ctx.fillStyle = "#CBD5E1";
        }

        ctx.textAlign = "center";
        ctx.font = `700 14px ${FONT_FAMILY}`;
        ctx.fillText(
          WEEKDAY_SINGLE_LABELS[dayIndex] ?? "",
          px + pillSize / 2,
          pillY + 20
        );
        ctx.font = `700 18px ${FONT_FAMILY}`;
        const mark =
          cell.status === "present"
            ? "✓"
            : cell.status === "absent"
              ? "✕"
              : "·";
        ctx.fillText(mark, px + pillSize / 2, pillY + 42);
      });

      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.ink;
      ctx.font = `700 28px ${FONT_FAMILY}`;
      ctx.fillText(
        student.attendancePercentage !== null
          ? `${student.attendancePercentage}%`
          : "—",
        padding + cardWidth - 28,
        ry + 62
      );
      ctx.textAlign = "left";
    });
  }

  y += listHeight + 24;
  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 20px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.fillText(
    `${APP_CONFIG.name}  ·  Monday–Sunday Report  ·  Asia/Karachi`,
    width / 2,
    y + 24
  );
  ctx.textAlign = "left";

  return canvasToBlob(canvas);
}

export async function renderMonthlyAttendancePng(
  data: MonthlyAttendanceResponse
): Promise<Blob> {
  const { students, dayCounts } = data.stats;
  const width = 1400;
  const padding = 40;
  const headerHeight = 152;
  const tableHeadHeight = 56;
  const rowHeight = 52;
  const nameWidth = 350;
  const totalsWidth = 110;
  const cardWidth = width - padding * 2;
  const cardHeight = tableHeadHeight + students.length * rowHeight + 12;
  const height = padding * 2 + headerHeight + 24 + cardHeight + 60;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not supported in this browser.");
  }
  ctx.scale(scale, scale);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  let y = padding;
  drawRoundedRect(ctx, padding, y, cardWidth, headerHeight, 24);
  ctx.fillStyle = COLORS.brandDark;
  ctx.fill();
  await drawLogo(ctx, padding + 32, y + 34, 84);
  ctx.fillStyle = COLORS.sage;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText(`${APP_CONFIG.name.toUpperCase()} · MONTHLY`, padding + 140, y + 62);
  ctx.fillStyle = COLORS.white;
  ctx.font = `700 40px ${FONT_FAMILY}`;
  ctx.fillText(data.monthLabel, padding + 140, y + 110);
  ctx.textAlign = "right";
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 48px ${FONT_FAMILY}`;
  ctx.fillText(
    data.stats.groupPercentage !== null ? `${data.stats.groupPercentage}%` : "—",
    padding + cardWidth - 32,
    y + 84
  );
  ctx.fillStyle = COLORS.sage;
  ctx.font = `600 18px ${FONT_FAMILY}`;
  ctx.fillText(
    `${data.stats.totalPresent} PRESENT · ${data.stats.totalAbsent} ABSENT`,
    padding + cardWidth - 32,
    y + 116
  );

  y += headerHeight + 24;
  drawRoundedRect(ctx, padding, y, cardWidth, cardHeight, 20);
  ctx.fillStyle = COLORS.surface;
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const daysX = padding + nameWidth;
  const dayWidth = (cardWidth - nameWidth - totalsWidth) / dayCounts.length;
  const right = padding + cardWidth - 24;

  ctx.font = `700 16px ${FONT_FAMILY}`;
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = "left";
  ctx.fillText("STUDENT", padding + 24, y + 35);
  ctx.textAlign = "center";
  dayCounts.forEach((_, index) =>
    ctx.fillText(String(index + 1), daysX + (index + 0.5) * dayWidth, y + 35)
  );
  ctx.textAlign = "right";
  ctx.fillText("TOTAL", right, y + 35);

  students.forEach((student, rowIndex) => {
    const ry = y + tableHeadHeight + rowIndex * rowHeight;
    const baseline = ry + rowHeight / 2 + 7;
    ctx.beginPath();
    ctx.moveTo(padding + 24, ry);
    ctx.lineTo(right, ry);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `600 21px ${FONT_FAMILY}`;
    drawNameWithStreak(
      ctx,
      student.name,
      student.streak,
      padding + 24,
      baseline,
      nameWidth - 36,
      28
    );

    const size = dayWidth - 4;
    student.days.forEach((cell, index) => {
      const cx = daysX + index * dayWidth + 2;
      const cy = ry + (rowHeight - size) / 2;
      drawRoundedRect(ctx, cx, cy, size, size, 6);
      ctx.fillStyle =
        cell.status === "present"
          ? COLORS.presentBg
          : cell.status === "absent"
            ? COLORS.absentBg
            : COLORS.surfaceSubtle;
      ctx.fill();
      if (cell.status === "unmarked") return;
      ctx.textAlign = "center";
      ctx.font = `700 15px ${FONT_FAMILY}`;
      ctx.fillStyle =
        cell.status === "present" ? COLORS.present : COLORS.absent;
      ctx.fillText(
        cell.status === "present" ? "✓" : "✕",
        cx + size / 2,
        cy + size / 2 + 5
      );
    });

    ctx.textAlign = "right";
    ctx.font = `700 24px ${FONT_FAMILY}`;
    ctx.fillStyle = COLORS.present;
    ctx.fillText(String(student.presentDays), right, baseline);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 18px ${FONT_FAMILY}`;
  ctx.fillText(
    `${APP_CONFIG.name}  ·  ${data.monthLabel}  ·  Asia/Karachi`,
    width / 2,
    y + cardHeight + 42
  );
  ctx.textAlign = "left";
  return canvasToBlob(canvas);
}

export async function shareOrDownloadPng(
  blob: Blob,
  filename: string,
  title: string
): Promise<"shared" | "downloaded"> {
  const file = new File([blob], filename, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title,
        files: [file],
      });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "shared";
      }
    }
  }

  downloadBlob(blob, filename);
  return "downloaded";
}
