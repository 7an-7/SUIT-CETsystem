export function gradeObjective(questions, answers) {
  let correct = 0;
  let unanswered = 0;
  for (const question of questions) {
    const picked = answers[question.id];
    if (!picked) unanswered += 1;
    else if (picked === question.answer) correct += 1;
  }
  const total = questions.length;
  return { total, correct, unanswered, wrong: total - correct - unanswered };
}

export function objectiveMistakes(questions, answers, source, createdAt) {
  return questions.filter(({ id, answer }) => answers[id] && answers[id] !== answer)
    .map((question) => ({
      ...source, id: question.id, question: question.q, options: question.options,
      answer: question.answer, userAnswer: answers[question.id], analysis: question.explain,
      wrongCount: 1, createdAt,
    }));
}
