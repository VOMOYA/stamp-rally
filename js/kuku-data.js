(function (root) {
  "use strict";

  const readings = [
    ["いんいちが いち", "いんにが に", "いんさんが さん", "いんしが し", "いんごが ご", "いんろくが ろく", "いんしちが しち", "いんはちが はち", "いんくが く"],
    ["にいちが に", "ににんが し", "にさんが ろく", "にしが はち", "にご じゅう", "にろく じゅうに", "にしち じゅうし", "にはち じゅうろく", "にく じゅうはち"],
    ["さんいちが さん", "さんにが ろく", "さざんが く", "さんし じゅうに", "さんご じゅうご", "さぶろく じゅうはち", "さんしち にじゅういち", "さんぱ にじゅうし", "さんく にじゅうしち"],
    ["しいちが し", "しにが はち", "しさん じゅうに", "しし じゅうろく", "しご にじゅう", "しろく にじゅうし", "ししち にじゅうはち", "しは さんじゅうに", "しく さんじゅうろく"],
    ["ごいちが ご", "ごに じゅう", "ごさん じゅうご", "ごし にじゅう", "ごご にじゅうご", "ごろく さんじゅう", "ごしち さんじゅうご", "ごは しじゅう", "ごっく しじゅうご"],
    ["ろくいちが ろく", "ろくに じゅうに", "ろくさん じゅうはち", "ろくし にじゅうし", "ろくご さんじゅう", "ろくろく さんじゅうろく", "ろくしち しじゅうに", "ろくは しじゅうはち", "ろっく ごじゅうし"],
    ["しちいちが しち", "しちに じゅうし", "しちさん にじゅういち", "しちし にじゅうはち", "しちご さんじゅうご", "しちろく しじゅうに", "しちしち しじゅうく", "しちは ごじゅうろく", "しちく ろくじゅうさん"],
    ["はちいちが はち", "はちに じゅうろく", "はちさん にじゅうし", "はちし さんじゅうに", "はちご しじゅう", "はちろく しじゅうはち", "はちしち ごじゅうろく", "はっぱ ろくじゅうし", "はっく しちじゅうに"],
    ["くいちが く", "くに じゅうはち", "くさん にじゅうしち", "くし さんじゅうろく", "くご しじゅうご", "くろく ごじゅうし", "くしち ろくじゅうさん", "くは しちじゅうに", "くく はちじゅういち"],
  ];
  const table = readings.map((row, i) => row.map((reading, j) => ({
    dan: i + 1, times: j + 1, answer: (i + 1) * (j + 1), reading,
  })));

  const stages = {
    up: { name: "あがり", mistakes: 2 },
    down: { name: "さがり", mistakes: 2 },
    random: { name: "ランダム", mistakes: 1, timed: true },
    review: { name: "おさらい クク", mistakes: 2 },
    master: { name: "ぜんぶの ランダム", mistakes: 2, timed: true },
  };
  const rowModes = ["up", "down", "random"];

  function shuffle(questions, random) {
    const shuffled = [...questions];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function questionsFor({ dan, mode }, levels, random = Math.random) {
    const row = table[dan - 1];
    if (mode === "up") return [...row];
    if (mode === "down") return [...row].reverse();
    if (mode === "random") return shuffle(row, random);
    if (mode === "master") return shuffle(table.flat(), random).slice(0, 20);
    return shuffle(table.filter((_, i) => levels[i] >= 1).flat(), random).slice(0, 9);
  }

  function createAttempt(stage, levels, random) {
    const queue = questionsFor(stage, levels, random);
    const total = queue.length;
    const allowance = stages[stage.mode].mistakes;
    let index = 0;
    let right = 0;
    let mistakes = 0;

    return {
      total,
      allowance,
      get question() { return queue[index]; },
      get right() { return right; },
      get retrying() { return index >= total && index < queue.length; },
      get hearts() { return Math.max(0, allowance - mistakes); },
      get done() { return index === queue.length; },
      get cleared() { return this.done && mistakes <= allowance; },
      answer(value) {
        const question = this.question;
        if (!question || !/^[0-9]{1,2}$/.test(value)) return null;
        const correct = Number(value) === question.answer;
        if (correct) {
          right += 1;
        } else {
          if (index < total) mistakes += 1;
          queue.push(question);
        }
        index += 1;
        return correct;
      },
    };
  }

  const api = { table, stages, rowModes, questionsFor, createAttempt };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StampKukuData = api;
})(globalThis);
