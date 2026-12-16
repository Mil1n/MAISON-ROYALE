import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Ref } from 'react';
import type { Save } from '../storage';
import hall from '../assets/lobby/hall.webp';
import roulette from '../assets/lobby/roulette.webp';
import blackjack from '../assets/lobby/blackjack.webp';
import baccarat from '../assets/lobby/baccarat.webp';
import videopoker from '../assets/lobby/videopoker.webp';
import slots from '../assets/lobby/slots.webp';
import holdem from '../assets/lobby/holdem.webp';
import dice from '../assets/lobby/dice.webp';
import plinko from '../assets/lobby/plinko.webp';
import safe from '../assets/lobby/safe.webp';
import treasure from '../assets/lobby/treasure.webp';
import '../lobby.css';

type GameId = Save['activeGame'];
const covers = {
  safe: { src: safe, subtitle: 'Подберите код за 4 попытки' },
  treasure: { src: treasure, subtitle: 'Найдите изумруды и заберите выигрыш' },
  roulette: { src: roulette, subtitle: 'Американское колесо' },
  blackjack: { src: blackjack, subtitle: 'Двадцать одно' },
  baccarat: { src: baccarat, subtitle: 'Punto Banco' },
  videopoker: { src: videopoker, subtitle: 'Jacks or Better' },
  slots: { src: slots, subtitle: 'Золотая линия' },
  holdem: { src: holdem, subtitle: 'Техасский покер' },
  dice: { src: dice, subtitle: 'Pass Line' },
  plinko: { src: plinko, subtitle: 'Шарик и карманы выплат' },
} satisfies Record<GameId, { src: string; subtitle: string }>;

type Props = {
  games: readonly { id: GameId; label: string }[];
  lastGame: { id: GameId; label: string };
  onEnter: (game: GameId) => void;
  headingRef: Ref<HTMLHeadingElement>;
};

export function GameLobby({ games, lastGame, onEnter, headingRef }: Props) {
  return (
    <div className="game-lobby">
      <section className="lobby-hero" aria-labelledby="lobby-title">
        <img className="lobby-hero-image" src={hall} alt="" fetchPriority="high" />
        <div className="lobby-hero-copy">
          <h1 id="lobby-title" tabIndex={-1} ref={headingRef}>Игровой <em>зал</em></h1>
          <p>{games.length} игр с общим балансом виртуальных фишек.</p>
          <button type="button" className="lobby-continue" onClick={() => onEnter(lastGame.id)}>
            <span>Продолжить <small>{lastGame.label}</small></span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="lobby-library" aria-labelledby="lobby-library-title">
        <h2 id="lobby-library-title">Выберите игру</h2>
        <ul className="lobby-cards">
          {games.map(game => (
            <li key={game.id}>
              <button type="button" className="lobby-card" data-table={game.id} onClick={() => onEnter(game.id)}>
                <img src={covers[game.id].src} alt="" width={460} height={460} decoding="async" />
                {(game.id === 'safe' || game.id === 'treasure') && <span className="lobby-new">Новинка</span>}
                <span className="lobby-card-label">
                  <span><strong>{game.label}</strong><small>{covers[game.id].subtitle}</small></span>
                  <ArrowUpRight size={19} aria-hidden="true" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
