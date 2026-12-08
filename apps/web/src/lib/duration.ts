import { differenceInSeconds } from "date-fns";

/** Formats milliseconds as `mm:ss` or `hh:mm:ss`. */
export const formatDuration = (ms: number) => {
  const difference = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(difference / 3600);
  const minutes = Math.floor((difference % 3600) / 60);
  const seconds = difference % 60;
  return `${hours > 0 ? `${hours.toString().padStart(2, "0")}:` : ""}${minutes
    .toString()
    .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
};

export const duration = (earlierDate: Date, laterDate: Date) =>
  formatDuration(differenceInSeconds(laterDate, earlierDate) * 1000);
