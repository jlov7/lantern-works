type Edition = 'doors' | 'table' | null;

export function editionName(edition: Edition) {
  if (edition === 'doors') return 'Two door prints';
  if (edition === 'table') return 'One table notice';
  return 'No booking';
}

export function atThePress(firstDay: boolean, hasPoster: boolean, edition: Edition) {
  if (firstDay) return {
    voice: 'Mina', title: 'Before the matinee',
    words: hasPoster ? 'Leave a space near the ticket hatch. That’s where people stand to count their change.' : 'I’ll put the chair out anyway.',
    terms: hasPoster ? 'The matinee poster is booked for today.' : 'No print is booked for this visit.',
    hasOrder: hasPoster,
  };
  const words = {
    doors: 'One on my door for people carrying their mending. One on Mina’s so they know they’ve found us.',
    table: 'Just the table, then. I’ll bring the tin of buttons.',
  };
  return {
    voice: 'Bea', title: 'Before the doors open',
    words: edition ? words[edition] : 'All right. I can take my mending back to the shop.',
    terms: edition ? `${editionName(edition)} · due at today’s closing bell.` : 'No print is booked for this visit.',
    hasOrder: !!edition,
  };
}

export function afterClosing(visited: boolean, edition: Edition, hung: number) {
  if (!visited) return { voice: 'Mina', title: 'The quiet foyer', words: 'I’ll leave the chair here. Someone might like to sit a while.' };
  if (!edition) return { voice: 'Bea', title: 'Mina keeps the chair', words: 'Mina said I could still sit with her after the film. I think I will.' };
  if (edition === 'table') return hung
    ? { voice: 'Bea', title: 'A place at the table', words: 'I’ll take the hard chair. Leave hers for whoever comes in first.' }
    : { voice: 'Bea', title: 'The empty table', words: 'I’ll tell Mina about the table myself.' };
  if (hung === 2) return { voice: 'Bea', title: 'A thread between two doors', words: 'I’ve turned the sign on my door. If anybody comes looking for me, they’ll know where to bring their mending.' };
  if (hung === 1) return { voice: 'Bea', title: 'The door without a notice', words: 'I can hang the one you finished. I’ll tell people about the other door myself.' };
  return { voice: 'Bea', title: 'Two bare doors', words: 'I’ll tell Mina the notices didn’t make it.' };
}
