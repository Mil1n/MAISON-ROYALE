import { describe, expect, it } from 'vitest';
import { newLounge, parseLounge, saveRoom, enterRoom, createSkillContest, playSkillTurn, questionFor } from './lounge';
import { newCampaignProgress } from './royal-campaign';
import { newDailyProgress } from './royal-daily';
import { newPuzzleRecords } from './royal-puzzles';
import { newRoyalTournamentData } from './royal-tournament';
import { initial } from './storage';
import { parseProfileBook, serializeBook } from './profiles';

describe('Royal Club, compatibility and separation',()=>{
 it('migrates a legacy lounge with completed puzzles, saved interiors and active arithmetic contest',()=>{
  let original=saveRoom({...newLounge(),appearance:{hall:'amber',felt:'navy',light:'soft',cards:'ivory'},completed:{...newLounge().completed,mahjong:2}},'Старая комната');
  original={...original,contest:createSkillContest(['Аня','Борис'],3,42)};
  original=playSkillTurn(original,questionFor(original.contest!).answer).data;
  expect(parseLounge(JSON.parse(JSON.stringify(original)))).toEqual(original);
  const updated={...original,royalCampaign:newCampaignProgress(),royalDaily:newDailyProgress(),royalRecords:newPuzzleRecords(),royalTournament:newRoyalTournamentData(),appearance:{...original.appearance,hall:'burgundy' as const}};
  const restored=parseLounge(JSON.parse(JSON.stringify(updated)));
  expect(restored).toEqual(updated);
  expect(enterRoom(restored,0).appearance).toEqual(original.appearance);
  expect(restored.contest?.scores[0]).toBe(100);
 });
 it('round-trips the upgraded lounge with old profile fields and unchanged virtual balance',()=>{
  const base=initial();
  const lounge={...newLounge(),royalCampaign:newCampaignProgress(),royalDaily:newDailyProgress(),royalRecords:newPuzzleRecords(),royalTournament:newRoyalTournamentData()};
  const profileBook=parseProfileBook(null);
  const book={...profileBook,profiles:profileBook.profiles.map(p=>({...p,save:{...p.save,club:{...p.save.club,lounge}}}))};
  const parsed=parseProfileBook(serializeBook(book));
  expect(parsed.profiles[0].save.club.lounge).toEqual(lounge);
  expect(parsed.profiles[0].save.balance).toEqual(base.balance);
  expect(parsed.profiles[0].save.bets).toEqual(base.bets);
  expect(parsed.profiles[0].save.rounds).toEqual(base.rounds);
 });
});
