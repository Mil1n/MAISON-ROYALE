import { payout, total, validId, validPocket, type Bet, type Round } from './game';
import { validBaccaratRound, type BaccaratRound } from './baccarat';
import { validVideoPokerHand, validVideoPokerRound, type VideoPokerHand, type VideoPokerRound } from './videoPoker';
import { validateDiceHand, validateDiceRound, type DiceHand, type DiceRound } from './dice';
import { evaluateSlots, validSlotStops, type SlotRound } from './slots';
import { parseHoldemHand, parseHoldemRound, type HoldemHand, type HoldemRound } from './holdem';
import { evaluatePlinko, validPlinkoPath, type PlinkoRound } from './plinko';
import { safePayout, treasurePayout, type SafeHand, type SafeRound, type TreasureHand, type TreasureRound } from './vault';
import { evaluateBlackjack, handValue, isBlackjackStake, validCard, type Card, type BJHand, type BJRound } from './blackjack';

import { arcadeGames, parseArcade, type Arcade } from './arcade';
import { isGame, type Game } from './catalog';
import { newClub, parseClub, progress, type Club } from './club';

export type BalancePoint = {id:string;date:string;balance:bigint;kind:'start'|Game|'topup'|'withdraw'|'reset'|'admin'|'shop'};
type SaveVersion = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type Save = {
 version:9;
 arcade: Arcade;
 club: Club;
 screen?:'lobby'|'table';
 animationSpeed:'slow'|'normal'|'fast';
 balanceHistory:BalancePoint[];
 baccarat:{rounds:BaccaratRound[]};
 videopoker:{hand:VideoPokerHand|null;rounds:VideoPokerRound[]};
 dice:{hand:DiceHand|null;rounds:DiceRound[]};
 slots:{rounds:SlotRound[]};
 plinko:{rounds:PlinkoRound[]};
 holdem:{hand:HoldemHand|null;rounds:HoldemRound[]};
 safe:{hand:SafeHand|null;rounds:SafeRound[]};
 treasure:{hand:TreasureHand|null;rounds:TreasureRound[]};
 activeGame:Game;
 blackjack:{hand:BJHand|null;rounds:BJRound[]};
 balance:bigint;
 bets:Bet[];
 lastBets:Bet[];
 rounds:Round[];
 sound:boolean;
 autoSpin:boolean;
 pending:Round|null;
};
export const KEY='maison-royale-v1';
export const initial = ():Save=>({version:9,arcade:{hand:null,rounds:[]},club:newClub(),animationSpeed:'normal',balanceHistory:[],baccarat:{rounds:[]},videopoker:{hand:null,rounds:[]},dice:{hand:null,rounds:[]},slots:{rounds:[]},plinko:{rounds:[]},safe:{hand:null,rounds:[]},treasure:{hand:null,rounds:[]},holdem:{hand:null,rounds:[]},activeGame:'roulette',blackjack:{hand:null,rounds:[]},balance:10000n,bets:[],lastBets:[],rounds:[],sound:true,autoSpin:true,pending:null});
const gamesByVersion:Record<SaveVersion,readonly Save['activeGame'][]>={
 1:['roulette'],
 2:['roulette'],
 3:['roulette','blackjack'],
 4:['roulette','blackjack','baccarat'],
 5:['roulette','blackjack','baccarat','videopoker','dice','holdem'],
 6:['roulette','blackjack','baccarat','videopoker','slots','holdem'],
 7:['roulette','blackjack','baccarat','videopoker','slots','holdem','dice','plinko'],
 8:['roulette','blackjack','baccarat','videopoker','slots','holdem','dice','plinko','safe','treasure'],
 9:['roulette','blackjack','baccarat','videopoker','slots','holdem','dice','plinko','safe','treasure',...arcadeGames],
};

const invalid = ():never => {throw new Error('Файл сохранения повреждён или имеет неподдерживаемый формат.');};
function record(value:unknown):Record<string,unknown> {
 if(!value||typeof value!=='object'||Array.isArray(value)) return invalid();
 return value as Record<string,unknown>;
}
// v1 used JSON numbers; only safe integers can be migrated without guessing
// digits already lost to floating-point rounding. v2+ store exact decimal text.
function amount(value:unknown,version:SaveVersion,signed=false):bigint {
 if(version===1){
  if(typeof value!=='number'||!Number.isSafeInteger(value)||(!signed&&value<0)) return invalid();
  return BigInt(value);
 }
 if(typeof value!=='string'||!(signed?/^(0|-?[1-9][0-9]*)$/:/^(0|[1-9][0-9]*)$/).test(value)) return invalid();
 return BigInt(value);
}
function bets(value:unknown,version:SaveVersion):Bet[] {
 if(!Array.isArray(value)||value.length>2000) return invalid();
 return value.map(entry=>{
  const bet=record(entry);
  if(!validId(bet.id)) return invalid();
  const stake=amount(bet.amount,version);
  if(stake<=0n) return invalid();
  return {id:bet.id,amount:stake};
 });
}
function round(value:unknown,version:SaveVersion):Round {
 const entry=record(value);
 if(typeof entry.id!=='string'||!entry.id.length||entry.id.length>=100||typeof entry.date!=='string'||!Number.isFinite(Date.parse(entry.date))||!validPocket(entry.number)) return invalid();
 const placed=bets(entry.bets,version),stake=amount(entry.stake,version),paid=amount(entry.payout,version),net=amount(entry.net,version,true);
 if(stake<=0n||stake!==total(placed)||paid!==payout(placed,entry.number)||net!==paid-stake) return invalid();
 return {id:entry.id,date:entry.date,number:entry.number,bets:placed,stake,payout:paid,net};
}
function cards(value:unknown,min=0):Card[] {
 if(!Array.isArray(value)||value.length<min||value.length>52||!value.every(validCard)) return invalid();
 return [...value];
}
function uniqueCards(...hands:Card[][]):boolean {
 const all=hands.flat();
 return all.length<=52&&new Set(all).size===all.length;
}
function blackjackIdentity(entry:Record<string,unknown>):{id:string;date:string;stake:bigint} {
 if(typeof entry.id!=='string'||!entry.id.length||entry.id.length>=100||typeof entry.date!=='string'||!Number.isFinite(Date.parse(entry.date))) return invalid();
 const stake=amount(entry.stake,3);
 if(!isBlackjackStake(stake)) return invalid();
 return {id:entry.id,date:entry.date,stake};
}
function blackjackHand(value:unknown):BJHand {
 const entry=record(value),identity=blackjackIdentity(entry);
 const player=cards(entry.player,2),dealer=cards(entry.dealer,2),deck=cards(entry.deck);
 const points=handValue(player);
 if(dealer.length!==2||player.length+dealer.length+deck.length!==52||!uniqueCards(player,dealer,deck)||points.total>=21||points.natural||points.bust||handValue(dealer).natural) return invalid();
 return {...identity,player,dealer,deck};
}
function blackjackRound(value:unknown):BJRound {
 const entry=record(value),identity=blackjackIdentity(entry);
 const player=cards(entry.player,2),dealer=cards(entry.dealer,2);
 if(!uniqueCards(player,dealer)||typeof entry.doubled!=='boolean'||(entry.doubled&&(identity.stake%4n!==0n||player.length!==3))) return invalid();
 const playerValue=handValue(player),dealerValue=handValue(dealer);
 if(!playerValue.bust&&!playerValue.natural&&!dealerValue.natural&&dealerValue.total<17) return invalid();
 if((playerValue.bust||playerValue.natural||dealerValue.natural)&&dealer.length!==2) return invalid();
 if(dealerValue.natural&&player.length!==2) return invalid();
 const paid=amount(entry.payout,3),net=amount(entry.net,3,true);
 const calculated=evaluateBlackjack(player,dealer,identity.stake,entry.doubled);
 if(entry.outcome!==calculated.outcome||paid!==calculated.payout||net!==calculated.net) return invalid();
 return {...identity,player,dealer,...calculated,doubled:entry.doubled};
}
function blackjackSave(value:unknown):Save['blackjack'] {
 const entry=record(value);
 if(!Array.isArray(entry.rounds)||entry.rounds.length>10000) return invalid();
 const rounds=entry.rounds.map(blackjackRound),ids=new Set(rounds.map(item=>item.id));
 const hand=entry.hand===null?null:blackjackHand(entry.hand);
 if(ids.size!==rounds.length||(hand&&ids.has(hand.id))) return invalid();
 return {hand,rounds};
}
function baccaratSave(value:unknown):Save['baccarat'] {
 const entry=record(value);
 if(!Array.isArray(entry.rounds)||entry.rounds.length>10000) return invalid();
 const rounds=entry.rounds.map(value=>{
  const item=record(value);
  if(typeof item.id!=='string'||!item.id.length||item.id.length>=100||typeof item.date!=='string'||!Number.isFinite(Date.parse(item.date))) return invalid();
  const round={...item,stake:amount(item.stake,4),payout:amount(item.payout,4),net:amount(item.net,4,true)};
  if(!validBaccaratRound(round as BaccaratRound)) return invalid();
  return round as BaccaratRound;
 });
 if(new Set(rounds.map(item=>item.id)).size!==rounds.length) return invalid();
 return {rounds};
}
type Identified={id:string;date:string};
/** Shared bounds and identity rules for games whose engines validate private state. */
function multiTurnSave<H extends Identified,R extends Identified>(value:unknown,parseHand:(value:unknown)=>H,parseRound:(value:unknown)=>R):{hand:H|null;rounds:R[]} {
 const entry=record(value);
 if(!Array.isArray(entry.rounds)||entry.rounds.length>10000) return invalid();
 const identity=<T extends Identified>(item:T):T=>{
  if(typeof item.id!=='string'||!item.id.length||item.id.length>=100||typeof item.date!=='string'||!Number.isFinite(Date.parse(item.date))) return invalid();
  return item;
 };
 const rounds=entry.rounds.map(value=>identity(parseRound(value)));
 const hand=entry.hand===null?null:identity(parseHand(entry.hand));
 const ids=new Set(rounds.map(round=>round.id));
 if(ids.size!==rounds.length||(hand&&ids.has(hand.id))) return invalid();
 return {hand,rounds};
}
function videoPokerSave(value:unknown):Save['videopoker'] {
 const parseHand=(value:unknown):VideoPokerHand=>{
  const entry=record(value),hand={...entry,stake:amount(entry.stake,5)} as VideoPokerHand;
  return validVideoPokerHand(hand)?hand:invalid();
 };
 const parseRound=(value:unknown):VideoPokerRound=>{
  const entry=record(value),round={...entry,stake:amount(entry.stake,5),payout:amount(entry.payout,5),net:amount(entry.net,5,true)} as VideoPokerRound;
  return validVideoPokerRound(round)?round:invalid();
 };
 return multiTurnSave(value,parseHand,parseRound);
}
function diceSave(value:unknown):Save['dice'] {
 const parseHand=(value:unknown):DiceHand=>{
  const entry=record(value),hand={...entry,stake:amount(entry.stake,5)};
  return validateDiceHand(hand)?hand:invalid();
 };
 const parseRound=(value:unknown):DiceRound=>{
  const entry=record(value),round={...entry,stake:amount(entry.stake,5),payout:amount(entry.payout,5),net:amount(entry.net,5,true)};
  return validateDiceRound(round)?round:invalid();
 };
 return multiTurnSave(value,parseHand,parseRound);
}
function slotsSave(value:unknown):Save['slots'] {
 const entry=record(value);
 if(!Array.isArray(entry.rounds)||entry.rounds.length>10000) return invalid();
 const rounds=entry.rounds.map(value=>{
  const {id,date,stops,stake:rawStake,payout,net}=record(value);
  if(typeof id!=='string'||!id.length||id.length>=100||typeof date!=='string'||!Number.isFinite(Date.parse(date))||!validSlotStops(stops)) return invalid();
  const stake=amount(rawStake,6);
  if(stake<=0n) return invalid();
  const calculated=evaluateSlots(stake,stops);
  if(calculated.payout!==amount(payout,6)||calculated.net!==amount(net,6,true)) return invalid();
  return {id,date,stake,stops,...calculated};
 });
 if(new Set(rounds.map(round=>round.id)).size!==rounds.length) return invalid();
 return {rounds};
}
function plinkoSave(value:unknown):Save['plinko'] {
 const entry=record(value);
 if(!Array.isArray(entry.rounds)||entry.rounds.length>10000) return invalid();
 const rounds=entry.rounds.map(value=>{
  const {id,date,path,stake:rawStake,pocket,payout,net}=record(value);
  if(typeof id!=='string'||!id.length||id.length>=100||typeof date!=='string'||!Number.isFinite(Date.parse(date))||!validPlinkoPath(path)) return invalid();
  const stake=amount(rawStake,7);
  if(stake<=0n) return invalid();
  const actual=evaluatePlinko(stake,path);
  if(actual.pocket!==pocket||actual.payout!==amount(payout,7)||actual.net!==amount(net,7,true)) return invalid();
  return {id,date,stake,path,...actual};
 });
 if(new Set(rounds.map(round=>round.id)).size!==rounds.length) return invalid();
 return {rounds};
}
function vaultSave<H extends SafeHand | TreasureHand>(value:unknown, payoutFor:(hand:H, finished:boolean)=>bigint|null) {
 const read=(value:unknown)=>{
  const entry=record(value);
  const hand={...entry,stake:amount(entry.stake,8)} as H;
  return {entry,hand};
 };
 return multiTurnSave(value, value=>{
  const {entry,hand}=read(value);
  if('payout' in entry || 'net' in entry || payoutFor(hand,false)!==null) return invalid();
  return hand;
 },value=>{
  const {entry,hand}=read(value);
  const payout=payoutFor(hand,true);
  if(payout===null||payout!==amount(entry.payout,8)||payout-hand.stake!==amount(entry.net,8,true)) return invalid();
  return {...hand,payout,net:payout-hand.stake};
 });
}
const pointKinds=new Set(['start',...gamesByVersion[9],'shop','topup','withdraw','reset','admin']);
function balanceHistory(value:unknown):BalancePoint[] {
 if(!Array.isArray(value)||value.length>1000) return invalid();
 const points=value.map(value=>{
  const point=record(value);
  if(typeof point.id!=='string'||!point.id.length||point.id.length>=100||typeof point.date!=='string'||!Number.isFinite(Date.parse(point.date))||!pointKinds.has(point.kind as string)) return invalid();
  return {id:point.id,date:point.date,balance:amount(point.balance,4),kind:point.kind as BalancePoint['kind']};
 });
 if(new Set(points.map(point=>point.id)).size!==points.length) return invalid();
 return points;
}
export function reservedChips(save:Save):bigint {
 return total(save.bets)+(save.arcade.hand?.stake??0n)+(save.blackjack.hand?.stake??0n)+(save.pending?.stake??0n)+(save.videopoker.hand?.stake??0n)+(save.holdem.hand?.stake??0n)+(save.dice.hand?.stake??0n)+(save.safe.hand?.stake??0n)+(save.treasure.hand?.stake??0n);
}
/** Record real wallet changes without turning every reservation into a loss. */
export function recordBalance(previous:Save,next:Save,kind:Exclude<BalancePoint['kind'],'start'>,id:string=crypto.randomUUID()):Save {
 const date=new Date().toISOString();
 const history=previous.balanceHistory.length?previous.balanceHistory:[{id:crypto.randomUUID(),date,balance:previous.balance+reservedChips(previous),kind:'start' as const}];
 // A recovered/saved settlement can be seen again, but must not create another point.
 if(history.some(point=>point.id===id)) return {...next,balanceHistory:history};
 return {...next,club:isGame(kind)?progress(next,kind):next.club,balanceHistory:[...history,{id,date,balance:next.balance+reservedChips(next),kind}].slice(-1000)};
}
export function parseSave(raw:string):Save {
 return parseSaveValue(JSON.parse(raw));
}
export function parseSaveValue(value:unknown):Save {
 const source=record(value);
 if(source.version!==1&&source.version!==2&&source.version!==3&&source.version!==4&&source.version!==5&&source.version!==6&&source.version!==7&&source.version!==8&&source.version!==9) return invalid();
 const version=source.version;
 if(typeof source.sound!=='boolean'||(source.autoSpin!==undefined&&typeof source.autoSpin!=='boolean')||(version!==1&&typeof source.autoSpin!=='boolean')||!Array.isArray(source.rounds)||source.rounds.length>10000) return invalid();
 const dice=version>=5?diceSave(source.dice):{hand:null,rounds:[]};
 if(version===6&&dice.hand) return invalid();
 const activeGame=version>=3?source.activeGame:'roulette';
 if(!gamesByVersion[version].some(game=>game===activeGame)) return invalid();
 const parsed:Save={
  version:9,
  club:version===9?parseClub(source.club):newClub(),
  arcade:version===9?parseArcade(source.arcade):{hand:null,rounds:[]},
  animationSpeed:version>=4?source.animationSpeed as Save['animationSpeed']:'normal',
  balanceHistory:version>=4?balanceHistory(source.balanceHistory):[],
  baccarat:version>=4?baccaratSave(source.baccarat):{rounds:[]},
  videopoker:version>=5?videoPokerSave(source.videopoker):{hand:null,rounds:[]},
  dice,
  slots:version>=6?slotsSave(source.slots):{rounds:[]},
  plinko:version>=7?plinkoSave(source.plinko):{rounds:[]},
  safe:version>=8?vaultSave(source.safe,safePayout):{hand:null,rounds:[]},
  treasure:version>=8?vaultSave(source.treasure,treasurePayout):{hand:null,rounds:[]},
  holdem:version>=5?multiTurnSave(source.holdem,parseHoldemHand,parseHoldemRound):{hand:null,rounds:[]},
  activeGame:activeGame as Save['activeGame'],
  blackjack:version>=3?blackjackSave(source.blackjack):{hand:null,rounds:[]},
  balance:amount(source.balance,version),
  bets:bets(source.bets,version),
  lastBets:bets(source.lastBets,version),
  rounds:source.rounds.map(entry=>round(entry,version)),
  sound:source.sound,
  autoSpin:source.autoSpin===undefined?true:source.autoSpin as boolean,
  pending:source.pending===null?null:round(source.pending,version),
 };
 if(version>=4&&!['slow','normal','fast'].includes(source.animationSpeed as string)) return invalid();
 if(version<9) parsed.club=progress(parsed);
 const unfinished=([[parsed.arcade.hand?.game??'heist',parsed.arcade.hand],['roulette',parsed.pending],['blackjack',parsed.blackjack.hand],['videopoker',parsed.videopoker.hand],['dice',dice.hand],['holdem',parsed.holdem.hand],['safe',parsed.safe.hand],['treasure',parsed.treasure.hand]] as const).filter(([,hand])=>hand!==null);
 if(unfinished.length>1) throw new Error('Нельзя сохранить одновременно два незавершённых раунда.');
 if(unfinished.length) parsed.activeGame=unfinished[0][0];
 if(version>=6&&source.screen!==undefined){
  if(source.screen!=='lobby'&&source.screen!=='table') return invalid();
  parsed.screen=unfinished.length?'table':source.screen;
 }
 const ids=new Set(parsed.rounds.map(entry=>entry.id));
 if(ids.size!==parsed.rounds.length) return invalid();
 if(parsed.pending&&(parsed.bets.length||ids.has(parsed.pending.id))) throw new Error('Некорректный незавершённый раунд.');
 return parsed;
}
export function stringifySave(save:Save,space?:number):string {
 return JSON.stringify(save,(_key,value:unknown)=>typeof value==='bigint'?value.toString():value,space);
}
export function recover(save:Save):Save {
 if(!save.pending) return save;
 const round=save.pending;
 return recordBalance(save,{...save,balance:save.balance+round.payout,rounds:[round,...save.rounds].slice(0,10000),pending:null},'roulette',round.id);
}
export function load():{save:Save;warning:string} {
 try {
  const raw=localStorage.getItem(KEY);
  return {save:raw?recover(parseSave(raw)):{...initial(),screen:'lobby'},warning:''};
 }catch {
  return {save:initial(),warning:'Не удалось прочитать сохранение. Используется новый баланс; исходные данные не изменены до следующего действия.'};
 }
}
export function persist(save:Save):boolean {
 try {localStorage.setItem(KEY,stringifySave(save));return true;}catch{return false;}
}
