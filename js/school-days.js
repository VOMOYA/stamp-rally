(function (root) {
  "use strict";

  const dayMs = 86_400_000;
  const utc = (year, month, day) => Date.UTC(year, month - 1, day);
  const iso = (time) => new Date(time).toISOString().slice(0, 10);
  const weekday = (time) => new Date(time).getUTCDay();
  const monday = (year, month, nth) => 1 + (8 - weekday(utc(year, month, 1))) % 7 + 7 * (nth - 1);
  const calendars = new Map();

  function calendar(year) {
    if (calendars.has(year)) return calendars.get(year);
    const national = new Map();
    const add = (month, day, name) => national.set(utc(year, month, day), name);
    const equinox = (base) => Math.floor(base + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));

    add(1, 1, "元日");
    add(1, year >= 2000 ? monday(year, 1, 2) : 15, "成人の日");
    add(2, 11, "建国記念の日");
    if (year >= 2020) add(2, 23, "天皇誕生日");
    if (year >= 1980 && year <= 2099) {
      add(3, equinox(20.8431), "春分の日");
      add(9, equinox(23.2488), "秋分の日");
    }
    add(4, 29, year >= 2007 ? "昭和の日" : year >= 1989 ? "みどりの日" : "天皇誕生日");
    add(5, 3, "憲法記念日");
    if (year >= 2007) add(5, 4, "みどりの日");
    add(5, 5, "こどもの日");
    add(9, year >= 2003 ? monday(year, 9, 3) : 15, "敬老の日");
    if (year === 2020 || year === 2021) {
      add(7, year === 2020 ? 23 : 22, "海の日");
      add(7, year === 2020 ? 24 : 23, "スポーツの日");
      add(8, year === 2020 ? 10 : 8, "山の日");
    } else {
      if (year >= 1996) add(7, year >= 2003 ? monday(year, 7, 3) : 20, "海の日");
      if (year >= 2016) add(8, 11, "山の日");
      add(10, year >= 2000 ? monday(year, 10, 2) : 10, year >= 2020 ? "スポーツの日" : "体育の日");
    }
    add(11, 3, "文化の日");
    add(11, 23, "勤労感謝の日");
    if (year >= 1989 && year <= 2018) add(12, 23, "天皇誕生日");
    if (year === 1989) add(2, 24, "昭和天皇の大喪の礼");
    if (year === 1990) add(11, 12, "即位礼正殿の儀");
    if (year === 1993) add(6, 9, "皇太子徳仁親王の結婚の儀");
    if (year === 2019) {
      add(5, 1, "天皇の即位の日");
      add(10, 22, "即位礼正殿の儀");
    }

    const days = new Map(national);
    for (const time of national.keys()) {
      if (weekday(time) === 0) {
        let substitute = time + dayMs;
        if (year >= 2007) while (national.has(substitute)) substitute += dayMs;
        if (!national.has(substitute)) days.set(substitute, "振替休日");
      }
    }
    if (year >= 1986) {
      for (const time of national.keys()) {
        const between = time + dayMs;
        if (!days.has(between) && national.has(between + dayMs)) days.set(between, "国民の休日");
      }
    }
    const result = new Map([...days].sort(([a], [b]) => a - b).map(([time, name]) => [iso(time), name]));
    calendars.set(year, result);
    return result;
  }

  const dateYear = (date) => Number(date.slice(0, 4));
  const weekdayOf = (date) => weekday(Date.parse(date));

  function holidays(year) {
    return [...calendar(year)].map(([date, name]) => ({ date, name }));
  }

  function dayKind(date, schoolDays = {}) {
    const override = schoolDays.overrides?.[date];
    if (override === "school" || override === "holiday") return override;
    if (schoolDays.breaks?.some(({ from, to }) => from <= date && date <= to)) return "holiday";
    if (calendar(dateYear(date)).has(date) || [0, 6].includes(weekdayOf(date))) return "holiday";
    return "school";
  }

  function nextHoliday(date) {
    const year = dateYear(date);
    return holidays(year).find((holiday) => holiday.date > date) ?? holidays(year + 1)[0];
  }

  // 日付だけで数えるので、夏時間や時刻が変わっても60日の境界はずれない。
  const daysFrom = (date, days) => iso(Date.parse(date) + days * dayMs);
  const api = { holidays, dayKind, nextHoliday, weekdayOf, daysFrom };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StampSchoolDays = api;
})(globalThis);
