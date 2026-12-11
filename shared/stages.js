export const stages = [
  { id: 'interesse', label: 'Interesse' },
  { id: 'enviada', label: 'Enviada' },
  { id: 'entrevista', label: 'Entrevista' },
  { id: 'finalizada', label: 'Finalizada' },
];

export const stageLabels = Object.fromEntries(stages.map(({ id, label }) => [id, label]));
