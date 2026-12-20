export function validateContestOptions(options) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 8) {
    throw new Error("مسابقه باید بین ۲ تا ۸ گزینه داشته باشد.");
  }
  const clean = options.map(x => String(x ?? "").trim());
  if (clean.some(x => !x || x.length > 180)) {
    throw new Error("متن گزینه‌ها باید بین ۱ تا ۱۸۰ نویسه باشد.");
  }
  if (new Set(clean.map(x => x.toLowerCase())).size !== clean.length) {
    throw new Error("گزینه‌های تکراری مجاز نیستند.");
  }
  return clean;
}

export function validateContestInput(input) {
  const title = String(input.title ?? "").trim();
  const question = String(input.question ?? "").trim();
  const description = String(input.description ?? "").trim();
  const options = validateContestOptions(input.options);
  const correctOptionIndex = Number(input.correctOptionIndex);
  if (title.length < 3 || title.length > 160) throw new Error("عنوان مسابقه معتبر نیست.");
  if (question.length < 5 || question.length > 3000) throw new Error("متن سؤال معتبر نیست.");
  if (!Number.isInteger(correctOptionIndex) || correctOptionIndex < 0 || correctOptionIndex >= options.length) {
    throw new Error("گزینه صحیح معتبر نیست.");
  }
  if (description.length > 2000) throw new Error("توضیحات بیش از حد طولانی است.");
  return { title, question, description: description || null, options, correctOptionIndex };
}

export function summarizeContest(submissions = []) {
  const total = submissions.length;
  const correct = submissions.filter(x => x.isCorrect).length;
  return {
    total,
    correct,
    incorrect: total - correct,
    accuracy: total ? Math.round(correct * 100 / total) : 0
  };
}
