import { playArcade, type ArcadeGame } from './arcade';
import { recordBalance, type Save } from './storage';

export function arcadeTurn(save:Save,game:ArcadeGame,stake:bigint,move?:number) {
  const cost = save.arcade.hand ? 0n : stake;
  if (save.activeGame!==game || save.screen==='lobby' || cost>save.balance || stake<=0n ||
      save.blackjack.hand || save.pending || save.holdem.hand || save.dice.hand || save.videopoker.hand ||
      save.treasure.hand || save.safe.hand) throw new Error('Нельзя сделать эту ставку.');
  const {hand,rounds,round} = playArcade(save.arcade,game,stake,move);
  const next = {...save,arcade:{hand,rounds},balance:save.balance-cost+(round?.payout??0n)};
  return {next:round ? recordBalance(save,next,game,round.id):next,round};
}
