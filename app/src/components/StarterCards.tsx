

interface StarterCard {
  emoji: string;
  text: string;
  hint: string;
  prompt: string;
}

const STARTERS: StarterCard[] = [
  { emoji: '🎂', text: 'Surprise someone with a cake', hint: 'Birthdays, celebrations', prompt: 'I want to surprise someone with a birthday cake. Can you help me find something special?' },
  { emoji: '🌹', text: 'Say it with flowers', hint: 'Roses and bouquets', prompt: 'I want to send flowers to someone. What do you have?' },
  { emoji: '🎁', text: 'Not sure what to get?', hint: 'Tell me who, I\'ll handle the rest', prompt: "I need a gift but I'm not sure what to get. Can you help?" },
  { emoji: '🍫', text: 'Send a chocolate box', hint: 'Premium gifting', prompt: 'I want to send a chocolate gift. What would you recommend?' },
  { emoji: '🛍️', text: 'Browse everything', hint: 'Explore gift categories', prompt: 'Show me all the categories on Kapruka.' },
  { emoji: '📦', text: 'Where\'s my order?', hint: 'Delivery progress', prompt: "I want to track my Kapruka order." },
];

interface StarterCardsProps {
  onSelect: (prompt: string) => void;
}

export function StarterCards({ onSelect }: StarterCardsProps) {
  return (
    <div className="starter-grid">
      {STARTERS.map((card, i) => (
        <button
          key={i}
          id={`starter-${i}`}
          className="starter-card"
          onClick={() => onSelect(card.prompt)}
          aria-label={card.text}
        >
          <span className="starter-card-emoji">{card.emoji}</span>
          <div>
            <div className="starter-card-text">{card.text}</div>
            <div className="starter-card-hint">{card.hint}</div>
          </div>
        </button>
      ))}
    </div>
  );
}
