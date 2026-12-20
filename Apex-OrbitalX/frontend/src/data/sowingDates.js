// The good days to sow inside the usual months (cropCalendar.js), as "MM-DD".
//   from, to - the good time in the source
//   aim      - the day we suggest. why says how we chose it
//   last     - until here the crop is late, after it the season is over
// No trial compared single days, so every aim is our reading of the source.
export const SOWING_DATES = {
  Paddy: [{
    from: "06-01", aim: "06-15", to: "06-30", last: "07-31",
    why: "The Raichur district plan says to sow irrigated paddy in June. We chose the middle of June. Sow the nursery then, and transplant 25 to 30 days later.",
    late: "June is the time to sow the nursery. In July, transplant seedlings that are ready, or ask the Raitha Samparka Kendra about a short-duration variety.",
    source: ["ICAR-CRIDA, Raichur district plan", "https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20(Pdf)/UAS,%20Raichur/KA10-Raichur%203.2.2011.pdf"],
  }],
  Wheat: [{
    from: "11-01", aim: "11-01", to: "11-25", last: "12-31",
    why: "Our guide says 1 to 25 November. In a trial at Vijayapura, wheat sown later gave less grain, so sow early in this time.",
    late: "The good time, 1 to 25 November, is over. In a trial at Vijayapura, wheat sown in early December gave about 30% less than in early November.",
    source: ["UAS Dharwad, Journal of Farm Sciences 2025", "https://epubs.icar.org.in/index.php/JFS/issue/download/4638/1561"],
  }],
  Sugarcane: [{
    from: "01-01", aim: "01-01", to: "02-28", last: "03-31",
    why: "Our guide says to plant from January. Planting late gives less cane, so plant early and finish by the end of February.",
    late: "The good time, January and February, is over. Planting late gives less cane.",
    source: ["NSL Sugars, questions and answers", "https://nslsugars.com/faqs.html"],
  }, {
    from: "07-01", aim: "07-01", to: "08-31", last: "08-31",
    why: "Cane planted in July or August is the 18-month crop. Plan for more months than for January cane.",
    source: ["NSL Sugars, questions and answers", "https://nslsugars.com/faqs.html"],
  }],
};
