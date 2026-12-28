import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutGrid, ArrowLeft, ChevronDown, CircleHelp, Coins, History, Plus, RotateCcw, Sparkles, Trash2, Undo2, Volume2, VolumeX, X, BarChart3, ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { ProfilePicker, ProfileAdmin } from './components/ProfilePanel';
import { GameLobby } from './components/GameLobby';
import { StakeControls } from './components/StakeControls';
import { StakePicker, type StakeSelection } from './components/StakePicker';
import { BettingTable } from './components/BettingTable';
import { Wheel } from './components/Wheel';
import { Withdrawal } from './components/Withdrawal';
import { BlackjackTable } from './components/BlackjackTable';
import { BaccaratTable } from './components/BaccaratTable';
import { VideoPokerTable } from './components/VideoPokerTable';
import { SlotTable } from './components/SlotTable';
import { HoldemTable } from './components/HoldemTable';
import { DiceTable } from './components/DiceTable';
import { SafeTable } from './components/SafeTable';
import { TreasureTable } from './components/TreasureTable';
import { startSafe, guessSafe, startTreasure, playTreasure } from './vault';
import { PlinkoTable } from './components/PlinkoTable';
import { AddedGameRules } from './components/AddedGameRules';
import { startVideoPoker, drawVideoPoker, isVideoPokerStake } from './videoPoker';
import { isSlotStake, playSlots } from './slots';
import { startHoldem, actHoldem, botAction, type HoldemAction } from './holdem';
import { isDiceStake, rollDice, startDice } from './dice';
import { plinkoTotals, type PlinkoBatch } from './plinko';
import { pendingPayout, preparePlinkoDrop } from './plinkoSession';
import { BalanceChart } from './components/BalanceChart';
import { isBaccaratStake, playBaccarat, type BaccaratBet, type BaccaratRound } from './baccarat';
import { startBlackjack, hitBlackjack, standBlackjack, doubleBlackjack, isBlackjackStake, type BJHand, type BJRound } from './blackjack';
import { withdrawalImage } from './withdrawalImage';
import { betName, color, colorName, money, parseMoneyInput, nextRotation, payout, randomNumber, total, type Round, type Pocket } from './game';
import { initial, recordBalance, type Save } from './storage';
import { addProfile, adjustProfileBalance, editProfile,
 removeProfile, selectProfile, updateProfileSave, type PlayerProfile, type ProfileBook, type ProfileDetails } from './profiles';
import { sound, wakeAudio, audioLevels } from './audio';
import { useAutoSpin } from './useAutoSpin';
import { SPIN_DURATION } from './ballMotion';
import { gameTabs, type Game } from './catalog';
import { ArcadeTable, revealTime } from './components/ArcadeTable';
import { isArcade, type ArcadeGame, type ArcadeRound } from './arcade';
import { arcadeTurn } from './arcadeSession';
import { Emblem, Member, Shop } from './components/Club';
import { TournamentPanel } from './components/Tournament';
import { shopAction, type Item } from './club';
import { BackupTools, exportSave } from './components/BackupTools';
import { useProfileBook, type ChangeProfiles } from './useProfileBook';
import { Rewards } from './components/Rewards';
import { LogicLounge, isLoungeTab, loungeTitles, type LoungeTab } from './components/LogicLounge';
import { newLounge } from './lounge';
const readableMoney=(value:bigint|number)=>money(value).replace(/[\u00a0\u202f]/g,' ');
type AddedGame=Exclude<Save['activeGame'],ArcadeGame|'roulette'|'blackjack'|'baccarat'|'safe'|'treasure'|'plinko'>;
type Settlement={id:string;payout:bigint;net:bigint};
const addedLabels={videopoker:'Видеопокер',holdem:'Техасский холдем'};
const hasActiveHand=(s:Save)=>Boolean(s.arcade.hand||s.blackjack.hand||s.videopoker.hand||s.holdem.hand||s.dice.hand||s.safe.hand||s.treasure.hand);
type Modal='balance'|'history'|'stats'|'rules'|'withdraw'|'settings'|'profiles'|'admin'|'club'|'shop'|'tournament'|'tables'|LoungeTab|null;
export default function App() {
 const {state,profile,getSave,changeProfiles} = useProfileBook();
 return <CasinoSession key={`${state.session}:${profile.id}`} profile={profile} book={state.book} damaged={state.damaged}
  storageError={state.storageError} warning={state.warning} getSave={getSave} changeProfiles={changeProfiles} />;
}

type CasinoSessionProps = {
 profile: PlayerProfile;
 book:ProfileBook;
 damaged:string|null;
 storageError: boolean;
 warning: string;
 getSave: () => Save;
 changeProfiles: ChangeProfiles;
};

function CasinoSession({profile,book,damaged,storageError,warning,getSave,changeProfiles}:CasinoSessionProps){
 const save=profile.save;
 const profiles=book.profiles;
 const [reveal,setReveal]=useState<{round:ArcadeRound;duration:number}|null>(null);
 useEffect(()=>{
  audioLevels(save.sound?save.club.effects:0,save.sound?save.club.music:0);
  const unlock=()=>{if(save.sound)wakeAudio();};
  window.addEventListener('pointerdown',unlock);
  window.addEventListener('keydown',unlock);
  return ()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);audioLevels(0,0);};
 },[save.sound,save.club.music,save.club.effects]);
 const [rouletteStake,setRouletteStake]=useState<StakeSelection>({mode:'chip',value:'100'});const [rotation,setRotation]=useState(0);const [spinning,setSpinning]=useState(false);const busy=useRef(false);
 const [ballPocket,setBallPocket]=useState<Pocket>(0);const [result,setResult]=useState<Pocket|null>(null);const [toast,setToast]=useState(warning);const [modal,setModal]=useState<Modal>(null);const [custom,setCustom]=useState('');const [reset,setReset]=useState(false);const timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [blackjackAnimating,setBlackjackAnimating]=useState(false),[blackjackPayout,setBlackjackPayout]=useState(0n);
 const blackjackBusy=useRef(false),blackjackResult=useRef<BJRound|null>(null);
 const onBlackjackPresentation=useCallback((value:boolean)=>{blackjackBusy.current=value;setBlackjackAnimating(value);},[]);
 const onBlackjackRevealed=useCallback((round:BJRound)=>{
  if(blackjackResult.current?.id!==round.id)return;
  blackjackResult.current=null;setBlackjackPayout(0n);
  setToast(`${round.outcome==='blackjack'?'Блэкджек!':round.outcome==='win'?'Вы выиграли':round.outcome==='push'?'Ничья':'Раунд проигран'} · ${round.net>0n?'+':''}${money(round.net)} фишек`);
  sound(round.net>0n?'win':'lose',getSave().sound);
 },[getSave]);
 const [baccaratAnimating,setBaccaratAnimating]=useState(false),[baccaratPayout,setBaccaratPayout]=useState(0n);
 const baccaratBusy=useRef(false),baccaratResult=useRef<BaccaratRound|null>(null);
 const onBaccaratPresentation=useCallback((value:boolean)=>{baccaratBusy.current=value;setBaccaratAnimating(value);},[]);
 const onBaccaratRevealed=useCallback((round:BaccaratRound)=>{
  if(baccaratResult.current?.id!==round.id)return;
  baccaratResult.current=null;setBaccaratPayout(0n);
  setToast(`Баккара · ${round.winner==='player'?'Игрок':round.winner==='banker'?'Банкир':'Ничья'} · ${round.net>0n?'+':''}${money(round.net)} фишек`);
  sound(round.net>0n?'win':'lose',getSave().sound);
 },[getSave]);
 const [addedAnimating,setAddedAnimating]=useState(false),[addedPayout,setAddedPayout]=useState(0n);
 const addedBusy=useRef(false),addedResult=useRef<{game:AddedGame;round:Settlement}|null>(null);
 const onAddedPresentation=useCallback((value:boolean)=>{addedBusy.current=value;setAddedAnimating(value);},[]);
 const onAddedRevealed=useCallback((round:Settlement)=>{
  const result=addedResult.current;if(result?.round.id!==round.id)return;
  addedResult.current=null;setAddedPayout(0n);
  if(result.game==='slots'||result.game==='dice')onAddedPresentation(false);
  else setToast(`${addedLabels[result.game]} · ${round.net>0n?'+':''}${money(round.net)} фишек`);
  if(round.net!==0n||result.game!=='slots')sound(round.net>0n?'win':'lose',getSave().sound);
 },[getSave,onAddedPresentation]);
 const onDiceRevealed=useCallback(()=>{
  const result=addedResult.current;
  if(result?.game==='dice')onAddedRevealed(result.round);
  else onAddedPresentation(false);
 },[onAddedRevealed,onAddedPresentation]);
 const slotRevealId=addedResult.current?.game==='slots'?addedResult.current.round.id:null;
 const [plinkoBatches,setPlinkoBatches]=useState<PlinkoBatch[]>([]);
 const livePlinko=useRef(plinkoBatches);
 const [lastPlinko,setLastPlinko]=useState<PlinkoBatch|null>(null);
 const updatePlinko=useCallback((batches:PlinkoBatch[])=>{
  livePlinko.current=batches;
  setPlinkoBatches(batches);
  onAddedPresentation(batches.length>0);
 },[onAddedPresentation]);
 const onPlinkoLanded=useCallback((batch:PlinkoBatch)=>{
  const pending=livePlinko.current;
  const index=pending.indexOf(batch);
  if(index<0)return;
  // All drops have the same flight time. An earlier drop is also due if timers coalesce.
  updatePlinko(pending.slice(index+1));
  setLastPlinko(batch);
  const {net}=plinkoTotals(batch);
  sound(net>0n?'win':net<0n?'lose':'chip',getSave().sound);
 },[getSave,updatePlinko]);
 const plinkoIds=new Set(plinkoBatches.flatMap(batch=>batch.map(round=>round.id)));
 const gameInfo=gameTabs.find(game=>game.id===save.activeGame)??gameTabs[0];
 const lounge=save.club.lounge??newLounge();
 const royalOpen=isLoungeTab(modal);
 const inLobby=save.screen==='lobby';
 const activeHand=hasActiveHand(save);
 const gameAnimating=blackjackAnimating||baccaratAnimating||addedAnimating;
 const navigationDisabled=spinning||gameAnimating||activeHand;
 const headingRef=useRef<HTMLHeadingElement>(null);
 const focusHeading=useRef(false);
 useEffect(()=>{
  if(!focusHeading.current)return;
  focusHeading.current=false;
  window.scrollTo(0,0);
  headingRef.current?.focus({preventScroll:true});
 },[inLobby]);
 const durationScale=save.animationSpeed==='slow'?1.5:save.animationSpeed==='fast'?.6:1;
 const displayedBalance=save.balance-(reveal?.round.payout??0n)-blackjackPayout-baccaratPayout-addedPayout-pendingPayout(plinkoBatches);
 const auto=useAutoSpin(!inLobby&&save.activeGame==='roulette'&&save.autoSpin&&save.bets.length>0&&!spinning&&!modal,spin);
 const dialogRef=useRef<HTMLElement>(null);
 const dialogOpen=modal!==null;
 useEffect(()=>{
  if(!dialogOpen)return;
  const previous=document.activeElement as HTMLElement|null;
  function trapFocus(event:KeyboardEvent){
   if(event.key!=='Tab')return;
   const dialog=dialogRef.current;
   const focusable=dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]');
   const items=Array.from(focusable??[]).filter(element=>element.getClientRects().length);
   if(!items.length)return;
   const first=items[0],last=items[items.length-1],active=document.activeElement;
   if(!dialog?.contains(active)||event.shiftKey&&active===first||!event.shiftKey&&active===last){
    event.preventDefault();
    (event.shiftKey?last:first).focus();
   }
  }
  dialogRef.current?.querySelector<HTMLButtonElement>('.modal-close')?.focus({preventScroll:true});
  document.addEventListener('keydown',trapFocus);
  return()=>{document.removeEventListener('keydown',trapFocus);previous?.focus({preventScroll:true});};
 },[dialogOpen]);
 useEffect(()=>{
  const dialog=dialogRef.current;
  if(modal&&!dialog?.contains(document.activeElement))dialog?.querySelector<HTMLButtonElement>('.modal-close')?.focus({preventScroll:true});
 },[modal]);
 const commit=(next:Save,required=false)=>{
  const error=changeProfiles(book=>updateProfileSave(book,profile.id,next),required);
  if(error)setToast(error);
  return error===null;
 };
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),6500);return()=>clearTimeout(timer);},[toast]);
 useEffect(()=>()=>{if(timeout.current)clearTimeout(timeout.current);},[]);
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setModal(null);setReset(false);}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[]);
 function place(id:string){
  const s=getSave();if(busy.current||hasActiveHand(s)||s.activeGame!=='roulette')return;
  const amount=rouletteStake.mode==='allin'?s.balance:parseMoneyInput(rouletteStake.value);
  if(amount===null||amount<=0n){setToast('Введите положительную целую сумму ставки.');return;}
  if(s.bets.length>=2000){setToast('Достигнут лимит фишек на раунд.');return;}
  if(s.balance<amount){setToast('Недостаточно фишек. Уменьшите сумму или пополните баланс.');return;}
  const bets=[...s.bets,{id,amount}];
  if(!commit({...s,balance:s.balance-amount,bets},true))return;
  if(s.autoSpin&&s.bets.length>0&&auto.seconds===null)auto.restart();
  setResult(null);
  sound('chip',s.sound);
 }
 function clear(){
  const s=getSave();
  if(busy.current||!s.bets.length)return;
  if(commit({...s,balance:s.balance+total(s.bets),bets:[]},true))auto.cancel();
 }
 function undo(){
  const s=getSave(), last=s.bets.at(-1);
  if(busy.current||!last)return;
  if(!commit({...s,balance:s.balance+last.amount,bets:s.bets.slice(0,-1)},true))return;
  if(s.autoSpin&&s.bets.length>1&&auto.seconds===null)auto.restart();
 }
 function repeat(){
  const s=getSave();
  if(busy.current)return;
  if(!s.lastBets.length){setToast('Сначала сыграйте один раунд.');return;}
  const available=s.balance+total(s.bets),stake=total(s.lastBets);
  if(stake>available){setToast('Недостаточно средств для повторения ставки.');return;}
  if(!commit({...s,balance:available-stake,bets:s.lastBets.map(b=>({...b}))},true))return;
  if(s.autoSpin&&s.bets.length>0&&auto.seconds===null)auto.restart();
  setResult(null);
  sound('chip',s.sound);
 }
 // The pending outcome is already durable. If the history write fails, recover() settles it on reload.
 function finish(){if(!busy.current)return;const s=getSave(),r=s.pending;if(!r)return;if(timeout.current)clearTimeout(timeout.current);commit(recordBalance(s,{...s,balance:s.balance+r.payout,pending:null,rounds:[r,...s.rounds].slice(0,10000)},'roulette',r.id));busy.current=false;setSpinning(false);setResult(r.number);setToast(`${r.number} · ${colorName(r.number)}. ${r.payout?`Возврат ${money(r.payout)} · итог ${r.net>=0n?'+':''}${money(r.net)}`:`Ставка не сыграла · ${money(r.net)}`}`);sound(r.net>0n?'win':'lose',s.sound);}
 function spin(){
  const s=getSave();
  if(s.screen==='lobby'||busy.current||hasActiveHand(s)||s.activeGame!=='roulette'||!s.bets.length||modal)return;
  auto.cancel();
  const number=randomNumber(),stake=total(s.bets),paid=payout(s.bets,number);
  const round:Round={id:crypto.randomUUID(),date:new Date().toISOString(),number,bets:s.bets.map(b=>({...b})),stake,payout:paid,net:paid-stake};
  if(!commit({...s,lastBets:s.bets,bets:[],pending:round},true))return;
  busy.current=true;setSpinning(true);setResult(null);setRotation(r=>nextRotation(r));setBallPocket(number);
  sound('spin',s.sound);
  timeout.current=setTimeout(finish,SPIN_DURATION*durationScale*1000+200);
  const wheel=document.querySelector('#roulette-panel .wheel-wrap');
  if(wheel&&(window.matchMedia('(max-width: 760px)').matches||wheel.getBoundingClientRect().top<0)){
   wheel.scrollIntoView({block:'center'});
  }
 }
 function focusBets(){
  const field=document.getElementById('roulette-bets');
  field?.scrollIntoView({block:'center'});
  field?.focus({preventScroll:true});
 }
 function showRound(game:Save['activeGame']){
  const table=document.getElementById(`${game}-panel`);
  if(table&&table.getBoundingClientRect().top<0)table.scrollIntoView({block:'start'});
 }
 function canNavigate(s:Save){
  return !busy.current&&!blackjackBusy.current&&!baccaratBusy.current&&!addedBusy.current&&!hasActiveHand(s);
 }
 function chooseGame(game:Save['activeGame']){
  const s=getSave();
  if(!canNavigate(s)||(s.screen!=='lobby'&&s.activeGame===game))return;
  auto.cancel();
  focusHeading.current=s.screen==='lobby';
  commit({...s,screen:'table',activeGame:game,club:{...s.club,visited:true}});
  if(game!=='roulette'&&s.bets.length)setToast(s.autoSpin?'Ставки на рулетке сохранены. По возвращении отсчёт начнётся заново.':'Ставки на рулетке сохранены.');
 }
 function openLobby(){
  const s=getSave();
  if(!canNavigate(s)||s.screen==='lobby')return;
  auto.cancel();
  focusHeading.current=true;
  commit({...s,screen:'lobby'});
 }
 function saveBlackjackTurn(s:Save,turn:{hand:BJHand|null;round:BJRound|null},reserved:bigint){
  if(reserved<0n||reserved>s.balance)return false;
  const balance=s.balance-reserved+(turn.round?.payout??0n);
  const blackjack={hand:turn.hand,rounds:turn.round?[turn.round,...s.blackjack.rounds].slice(0,10000):s.blackjack.rounds};
  const next:Save={...s,balance,blackjack,activeGame:'blackjack'};
  if(!commit(turn.round?recordBalance(s,next,'blackjack',turn.round.id):next,true))return false;
  if(turn.round){blackjackResult.current=turn.round;setBlackjackPayout(turn.round.payout);setToast('');}
  sound('cards',s.sound);
  return true;
 }
 function dealBlackjack(stake:bigint){
  const s=getSave();if(busy.current||hasActiveHand(s)||s.activeGame!=='blackjack')return;
  if(!isBlackjackStake(stake)){setToast('Для блэкджека выберите ставку от 2 фишек, кратную 2.');return;}
  if(stake>s.balance){setToast('Недостаточно фишек для этой ставки.');return;}
  if(saveBlackjackTurn(s,startBlackjack(stake),stake))showRound('blackjack');
 }
 function actBlackjack(action:'hit'|'stand'|'double'){
  const s=getSave(),h=s.blackjack.hand;if(busy.current||!h||s.activeGame!=='blackjack')return;
  if(action==='double'&&(h.player.length!==2||s.balance<h.stake)){setToast('Удвоение доступно на первых двух картах при достаточном балансе.');return;}
  const turn=action==='hit'?hitBlackjack(h):action==='stand'?standBlackjack(h):doubleBlackjack(h);
  saveBlackjackTurn(s,turn,action==='double'?h.stake:0n);
 }
 function dealBaccarat(stake:bigint,bet:BaccaratBet){
  const s=getSave();if(busy.current||hasActiveHand(s)||s.activeGame!=='baccarat')return;
  if(!isBaccaratStake(stake)){setToast('Для баккары выберите ставку от 20 фишек, кратную 20.');return;}
  if(stake>s.balance){setToast('Недостаточно фишек для этой ставки.');return;}
  const round=playBaccarat(stake,bet);
  const next:Save={...s,balance:s.balance-stake+round.payout,baccarat:{rounds:[round,...s.baccarat.rounds].slice(0,10000)}};
  if(!commit(recordBalance(s,next,'baccarat',round.id),true))return;
  baccaratResult.current=round;setBaccaratPayout(round.payout);setToast('');
  sound('cards',s.sound);showRound('baccarat');
 }
 function revealAdded(s:Save,next:Save,game:AddedGame,round:Settlement){
  if(!commit(recordBalance(s,next,game,round.id),true))return false;
  addedResult.current={game,round};setAddedPayout(round.payout);setToast('');return true;
 }
 function gameError(error:unknown){setToast(error instanceof Error?error.message:'Не удалось выполнить ход.');}
 function dealVideoPoker(stake:bigint){
  const s=getSave();if(busy.current||hasActiveHand(s)||s.activeGame!=='videopoker')return;
  if(!isVideoPokerStake(stake)||stake>s.balance){setToast('Выберите положительную целую ставку в пределах баланса.');return;}
  try{
   const hand=startVideoPoker(stake);
   if(!commit({...s,balance:s.balance-stake,videopoker:{...s.videopoker,hand}},true))return;
   sound('cards',s.sound);
   showRound('videopoker');
  }catch(error){gameError(error);}
 }
 function drawPoker(held:number[]){
  const s=getSave(),h=s.videopoker.hand;if(!h||s.activeGame!=='videopoker')return;
  try{const round=drawVideoPoker(h,held);revealAdded(s,{...s,balance:s.balance+round.payout,videopoker:{hand:null,rounds:[round,...s.videopoker.rounds].slice(0,10000)}},'videopoker',round);}catch(error){gameError(error);}
 }
 function spinSlots(stake:bigint){
  const s=getSave();
  if(busy.current||addedBusy.current||s.activeGame!=='slots'||hasActiveHand(s))return;
  if(!isSlotStake(stake)||stake>s.balance){setToast('Выберите целую ставку от 1 фишки в пределах баланса.');return;}
  try{
   const round=playSlots(stake);
   const next:Save={...s,balance:s.balance-stake+round.payout,slots:{rounds:[round,...s.slots.rounds].slice(0,10000)}};
   if(revealAdded(s,next,'slots',round)){
    onAddedPresentation(true);
    sound('spin',s.sound);
    showRound('slots');
   }
  }catch(error){gameError(error);}
 }
 function throwDice(stake?:bigint){
  const s=getSave(),hand=s.dice.hand;
  if(busy.current||addedBusy.current||s.activeGame!=='dice'||(!hand&&hasActiveHand(s)))return;
  const reserved=hand?0n:stake;
  if(reserved===undefined||reserved>s.balance||(!hand&&!isDiceStake(reserved))){
   setToast('Выберите целую ставку от 1 фишки в пределах баланса.');
   return;
  }
  try{
   const turn=hand?rollDice(hand):startDice(reserved);
   const round=turn.round;
   const next:Save={
    ...s,
    balance:s.balance-reserved+(round?.payout??0n),
    dice:{hand:turn.hand,rounds:round?[round,...s.dice.rounds].slice(0,10000):s.dice.rounds},
   };
   const saved=round?revealAdded(s,next,'dice',round):commit(next,true);
   if(!saved)return;
   onAddedPresentation(true);
   sound('dice',s.sound);
   showRound('dice');
  }catch(error){gameError(error);}
 }
 function dropPlinko(stake:bigint,count:number){
  const s=getSave();
  if(busy.current||s.activeGame!=='plinko'||s.screen==='lobby'||hasActiveHand(s)||modal)return;
  try{
   const pending=livePlinko.current;
   const {batch,next}=preparePlinkoDrop(s,pending,stake,count);
   if(!commit(next,true))return;
   updatePlinko([...pending,batch]);
   setToast('');
   sound('plinko',s.sound);
  }catch(error){gameError(error);}
 }
 function startVault(stake:bigint,traps?:number){
  const s=getSave();
  if(!canNavigate(s)||s.screen==='lobby'||s.activeGame!==(traps===undefined?'safe':'treasure'))return;
  if(stake<=0n||stake>s.balance){setToast('Выберите целую ставку от 1 фишки в пределах баланса.');return;}
  try{
   const table=traps===undefined
    ? {safe:{...s.safe,hand:startSafe(stake)}}
    : {treasure:{...s.treasure,hand:startTreasure(stake,traps)}};
   if(!commit({...s,...table,balance:s.balance-stake},true))return;
   setToast('');
   sound('chip',s.sound);
   showRound(s.activeGame);
  }catch(error){gameError(error);}
 }
 function saveVaultMove(s:Save,next:Save,round:Settlement|null){
  const result=round?recordBalance(s,{...next,balance:s.balance+round.payout},s.activeGame,round.id):next;
  if(!commit(result,true))return;
  setToast('');
  sound(!round||round.net===0n?'chip':round.net>0n?'win':'lose',s.sound);
 }
 function checkCode(guess:string){
  const s=getSave();
  if(s.activeGame!=='safe'||!s.safe.hand||modal)return;
  try{
   const {hand,round}=guessSafe(s.safe.hand,guess);
   const rounds=round?[round,...s.safe.rounds].slice(0,10000):s.safe.rounds;
   saveVaultMove(s,{...s,safe:{hand,rounds}},round);
  }catch(error){gameError(error);}
 }
 function chooseTreasure(move:number|'collect'){
  const s=getSave();
  if(s.activeGame!=='treasure'||!s.treasure.hand||modal)return;
  try{
   const {hand,round}=playTreasure(s.treasure.hand,move);
   const rounds=round?[round,...s.treasure.rounds].slice(0,10000):s.treasure.rounds;
   saveVaultMove(s,{...s,treasure:{hand,rounds}},round);
  }catch(error){gameError(error);}
 }
 function dealHoldem(buyin:bigint){
  const s=getSave();if(busy.current||hasActiveHand(s)||s.activeGame!=='holdem')return;
  if(buyin<200n||buyin>s.balance){setToast('Бай-ин — целое число от 200 фишек в пределах баланса.');return;}
  try{
   const turn=startHoldem(buyin,s.holdem.rounds.length?(s.holdem.rounds[0].dealer+1)%3:0);
   const next:Save={...s,balance:s.balance-buyin+(turn.round?.payout??0n),holdem:{hand:turn.hand,rounds:turn.round?[turn.round,...s.holdem.rounds].slice(0,10000):s.holdem.rounds}};
   if(turn.round){
    if(!revealAdded(s,next,'holdem',turn.round))return;
   }else{
    if(!commit(next,true))return;
    sound('cards',s.sound);
   }
   showRound('holdem');
  }catch(error){gameError(error);}
 }
 function playHoldem(action?:HoldemAction){
  const s=getSave(),h=s.holdem.hand;if(busy.current||!h||s.activeGame!=='holdem'||(action?h.actor!==0:h.actor===0))return;
  try{
   const turn=actHoldem(h,action??botAction(h));
   const next:Save={...s,balance:s.balance+(turn.round?.payout??0n),holdem:{hand:turn.hand,rounds:turn.round?[turn.round,...s.holdem.rounds].slice(0,10000):s.holdem.rounds}};
   if(turn.round)revealAdded(s,next,'holdem',turn.round);else if(commit(next,true))sound('chip',s.sound);
  }catch(error){gameError(error);}
 }
 function openWithdrawal(){if(busy.current||blackjackBusy.current||baccaratBusy.current||addedBusy.current||!withdrawalImage)return;auto.cancel();setModal('withdraw');}
 function withdrawBalance(amount:bigint):string|null{
  const s=getSave();
  if(modal!=='withdraw'||busy.current||blackjackBusy.current||baccaratBusy.current||addedBusy.current)return 'Дождитесь окончания раунда.';
  if(amount<=0n||amount>s.balance)return 'Введите положительную целую сумму в пределах доступного баланса.';
  return commit(recordBalance(s,{...s,balance:s.balance-amount},'withdraw'),true)?null:'Не удалось сохранить списание. Попробуйте снова.';
 }
 function addBalance(amount:bigint|null){const s=getSave();if(busy.current||blackjackBusy.current||baccaratBusy.current||addedBusy.current)return;if(amount===null||amount<=0n){setToast('Введите положительную целую сумму пополнения.');return;}if(!commit(recordBalance(s,{...s,balance:s.balance+amount},'topup'),true))return;setModal(null);setCustom('');setToast(`Баланс пополнен на ${money(amount)} фишек`);}
 function profileChange(change: (book:ProfileBook)=>ProfileBook){
  if(busy.current||blackjackBusy.current||baccaratBusy.current||addedBusy.current)return 'Дождитесь окончания анимации.';
  return changeProfiles(change);
 }
 function createProfile(details:ProfileDetails,activate:boolean){
  const id=crypto.randomUUID();
  const error=profileChange(book=>addProfile(book,id,details,activate));
  return error===null?{id,error:null}:{id:null,error};
 }
 function favorite(game:Game) {
  const s=getSave(), list=s.club.favorites;
  const favorites=list.includes(game)?list.filter(id=>id!==game):[...list,game];
  commit({...s,club:{...s.club,favorites}},true);
 }
 function buy(id:Item) {
  const s=getSave();
  if (!canNavigate(s)) return;
  try {
   const next=shopAction(s,id);
   if(commit(next.balance===s.balance?next:recordBalance(s,next,'shop'),true)) sound('chip',s.sound);
  } catch(e) {gameError(e);}
 }
 function playArcade(stake:bigint,move?:number) {
  const s=getSave();
  if(!isArcade(s.activeGame)||addedBusy.current||modal)return;
  try {
   const {next,round}=arcadeTurn(s,s.activeGame,stake,move);
   if(!commit(next,true))return;
   const duration=round?revealTime(s.activeGame,durationScale):0;
   sound(s.activeGame==='yacht'?'dice':s.activeGame==='hilo'||s.activeGame==='duel'?'cards':duration?'spin':'chip',s.sound);
   if (!s.arcade.hand) showRound(s.activeGame);
   if (!round)return;
   const done=()=>{
    setReveal(null);
    onAddedPresentation(false);
    sound(round.net>0n?'win':round.net<0n?'lose':'chip',getSave().sound);
   };
   if(duration) {
    onAddedPresentation(true);
    setReveal({round,duration});
    timeout.current=setTimeout(done,duration);
   } else done();
  } catch(e){ gameError(e); }
 }
 const displayedBets=save.pending?.bets??save.bets,stake=total(displayedBets),rounds=save.rounds,net=rounds.reduce((s,r)=>s+r.net,0n);
 const largestWin=rounds.reduce((best,r)=>r.net>best?r.net:best,0n);
 const rouletteSelection=rouletteStake.mode==='allin'?{...rouletteStake,value:save.balance.toString()}:rouletteStake;
 return <div className="app-shell" data-style={save.club.equipped.join(' ')} data-lounge-hall={lounge.appearance.hall} data-lounge-light={lounge.appearance.light} data-lounge-felt={lounge.appearance.felt} data-lounge-cards={lounge.appearance.cards}>
  <Rewards save={save} busy={gameAnimating||spinning||!!reveal}/>
  <header className="header">
   <button type="button" className="brand brand-home" aria-label="Maison Royale — игровой зал" disabled={navigationDisabled} onClick={openLobby}>
    <span className="brand-symbol" aria-hidden="true">♜</span><span>MAISON <b>ROYALE</b></span>
   </button>
   <button type="button" className="profile-trigger" aria-label={`Профили · ${profile.name}`} aria-haspopup="dialog" onClick={()=>setModal('profiles')}>
    <Emblem profile={profile}/><span>{profile.name}</span><ChevronDown size={15} aria-hidden="true"/>
   </button>
   <div className="header-right">
    <button className="header-settings" type="button" aria-label="Настройки" title="Настройки" onClick={()=>setModal('settings')}><SlidersHorizontal size={17} aria-hidden="true"/></button>
    <button className="icon-button" onClick={()=>commit({...getSave(),sound:!getSave().sound})} aria-label={save.sound?'Выключить звук':'Включить звук'} title="Звук">{save.sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
    <div className="balance"><span>ВАШ БАЛАНС</span><strong><Coins size={17}/><span className="balance-amount" title={money(displayedBalance)}>{money(displayedBalance)}</span> <small>фишек</small></strong></div>
    {withdrawalImage&&<button className="withdraw-button" aria-label="Вывести фишки" title="Вывести фишки" disabled={spinning||gameAnimating} onClick={openWithdrawal}><ArrowUpRight size={17}/><span>Вывести</span></button>}
    <button className="plus-button" aria-label="Пополнить баланс" title="Пополнить баланс" disabled={spinning||gameAnimating} onClick={()=>setModal('balance')}><Plus size={20}/></button>
   </div>
  </header>

  <main className="app-main">
   {inLobby?<GameLobby save={save} open={setModal} onFavorite={favorite} onEnter={chooseGame} headingRef={headingRef}/>:
   <>
    <div className="table-navigation">
     <button type="button" className="lobby-back" disabled={navigationDisabled} title={navigationDisabled?'После завершения раунда':undefined} onClick={openLobby}><ArrowLeft size={17} aria-hidden="true"/> Зал</button>
     <button className="switch-table" disabled={navigationDisabled} onClick={()=>setModal('tables')}>
      <LayoutGrid size={16}/> Выбрать стол <ChevronDown size={15}/>
     </button>
    </div>
    <section className="title-row table-heading">
     <h1 id="game-title" tabIndex={-1} ref={headingRef}>{gameInfo.title}{gameInfo.accent&&<> <em>{gameInfo.accent}</em></>}</h1>
     <button type="button" className="text-button rules-button" onClick={()=>setModal('rules')}><CircleHelp size={16}/> Правила игры <ChevronDown size={14}/></button>
    </section>
 {isArcade(save.activeGame)?<div id={save.activeGame+'-panel'} role="region" aria-labelledby="game-title">
  <ArcadeTable key={save.activeGame} game={save.activeGame} state={save.arcade} balance={displayedBalance}
   duration={reveal?.duration??0} onPlay={playArcade}/>
 </div>:save.activeGame==='roulette'?<div id="roulette-panel" role="region" aria-labelledby="game-title"><section className="casino-table"><div className="table-topline"><span><span className="live-dot"/> СТОЛ № 01 <i/> AMERICAN ROULETTE</span><span className="table-limit">СТАВКИ ОТ 1 · ВЫПЛАТА ДО 35:1</span></div><div className="play-layout"><Wheel durationScale={durationScale} soundEnabled={save.sound} pocket={ballPocket} rotation={rotation} spinning={spinning} onComplete={()=>{if(busy.current)finish();}} result={result}/><div className="bet-area"><div className="bet-area-header"><span>{spinning?'СТАВКИ ЗАКРЫТЫ':'ДЕЛАЙТЕ ВАШИ СТАВКИ'}</span><span className="subtle">{spinning?'Колесо вращается…':'Выберите сумму и поле'}</span></div>
 <div className={`auto-spin-bar ${auto.seconds!==null?'counting':''}`}><label className="auto-switch"><input type="checkbox" checked={save.autoSpin} disabled={spinning||gameAnimating} onChange={e=>commit({...getSave(),autoSpin:e.target.checked})}/><span className="switch-track"/><span>Автозапуск · 7 сек</span></label><span className="countdown" role="timer" aria-label="До автоматического вращения">{spinning?'Идёт вращение':auto.seconds!==null?<>Старт через <strong>{auto.seconds}</strong> сек</>:save.autoSpin?(save.bets.length?'Отсчёт приостановлен':'Отсчёт после первой ставки'):'Ручной запуск'}</span></div><BettingTable bets={displayedBets} place={place} disabled={spinning||gameAnimating} result={result}/><div className="bet-tools"><button onClick={undo} disabled={spinning||!save.bets.length}><Undo2 size={15}/> Отменить <span className="desktop-only">последнюю ставку</span></button><button onClick={clear} disabled={spinning||!save.bets.length}><Trash2 size={14}/> Очистить <span className="desktop-only">ставки</span></button><button onClick={repeat} disabled={spinning||!save.lastBets.length}><RotateCcw size={14}/> Повторить ставку</button></div><div className="last-results"><span>ПОСЛЕДНИЕ ЧИСЛА</span><div className="results-list">{rounds.length?rounds.slice(0,20).map((r,i)=><span key={r.id} className={`result-number ${color(r.number)} ${i===0?'latest':''}`}>{r.number}</span>):<span className="empty-results">История начнётся с первого вращения</span>}</div></div></div></div>
 <StakeControls detail={`${readableMoney(stake)} фишек на поле`}
  options={<StakePicker selection={rouletteSelection} balance={save.balance} disabled={spinning||gameAnimating}
   onChange={next=>{setRouletteStake(next);if(next.mode!=='custom')sound('chip',save.sound);}}
   hint="Выберите фишку и нажмите на нужную ячейку поля."/>}>
  {spinning||save.bets.length>0?
   <motion.button type="button" whileTap={{scale:.98}} className="spin-button" disabled={spinning} onClick={spin}>
    <RotateCcw size={19} className={spinning?'rotating':''}/>{spinning?'Вращение…':'Крутить'}
   </motion.button>:
   <button type="button" className="spin-button" onClick={focusBets}>К ставкам</button>}
 </StakeControls></section>
 <section className="lower-grid"><div className="session-card"><div className="section-heading"><span><BarChart3 size={17}/> Ваша игровая сессия</span><button onClick={()=>setModal('stats')}>Вся статистика →</button></div><div className="session-stats"><div><span>Всего вращений</span><strong>{rounds.length}</strong></div><div><span>Победных раундов</span><strong>{rounds.filter(r=>r.net>0n).length}</strong></div><div><span>Чистый результат</span><strong className={net>0n?'positive':net<0n?'negative':''}>{net>0n?'+':''}{readableMoney(net)} <small>фишек</small></strong></div></div></div><div className="history-card"><History size={24}/><div><h3>У каждой ставки своя история</h3><p>Все ваши раунды — в одном месте</p></div><button className="icon-button" aria-label="Открыть историю ставок" onClick={()=>setModal('history')}>→</button></div></section>
 </div>:save.activeGame==='blackjack'?<div id="blackjack-panel" role="region" aria-labelledby="game-title"><BlackjackTable durationScale={durationScale} onPresentationChange={onBlackjackPresentation} onRoundRevealed={onBlackjackRevealed} balance={displayedBalance} hand={save.blackjack.hand} rounds={save.blackjack.rounds} disabled={spinning||gameAnimating} onDeal={dealBlackjack} onHit={()=>actBlackjack('hit')} onStand={()=>actBlackjack('stand')} onDouble={()=>actBlackjack('double')}/></div>:save.activeGame==='baccarat'?<div id="baccarat-panel" role="region" aria-labelledby="game-title"><BaccaratTable durationScale={durationScale} balance={displayedBalance} rounds={save.baccarat.rounds} disabled={spinning||gameAnimating} onDeal={dealBaccarat} onPresentationChange={onBaccaratPresentation} onRoundRevealed={onBaccaratRevealed}/></div>:save.activeGame==='videopoker'?<div id="videopoker-panel" role="region" aria-labelledby="game-title"><VideoPokerTable balance={displayedBalance} hand={save.videopoker.hand} rounds={save.videopoker.rounds} disabled={spinning||gameAnimating} durationScale={durationScale} onDeal={dealVideoPoker} onDraw={drawPoker} onPresentationChange={onAddedPresentation} onRoundRevealed={onAddedRevealed}/></div>:save.activeGame==='slots'?<div id="slots-panel" role="region" aria-labelledby="game-title"><SlotTable balance={displayedBalance} rounds={save.slots.rounds} disabled={spinning||gameAnimating} durationScale={durationScale} revealId={slotRevealId} onSpin={spinSlots} onRoundRevealed={onAddedRevealed}/></div>:save.activeGame==='holdem'?<div id="holdem-panel" role="region" aria-labelledby="game-title"><HoldemTable balance={displayedBalance} hand={save.holdem.hand} rounds={save.holdem.rounds} disabled={spinning||gameAnimating} durationScale={durationScale} onStart={dealHoldem} onAction={playHoldem} onBot={()=>playHoldem()} onPresentationChange={onAddedPresentation} onRoundRevealed={onAddedRevealed}/></div>:
  save.activeGame==='dice'?<div id="dice-panel" role="region" aria-labelledby="game-title">
   <DiceTable balance={displayedBalance} hand={save.dice.hand} rounds={save.dice.rounds} rolling={addedAnimating}
    durationScale={durationScale} onRoll={throwDice} onRollRevealed={onDiceRevealed}/>
  </div>:save.activeGame==='safe'?<div id="safe-panel" role="region" aria-labelledby="game-title">
   <SafeTable balance={displayedBalance} hand={save.safe.hand} rounds={save.safe.rounds}
    durationScale={durationScale} onStart={startVault} onGuess={checkCode}/>
  </div>:save.activeGame==='treasure'?<div id="treasure-panel" role="region" aria-labelledby="game-title">
   <TreasureTable balance={displayedBalance} hand={save.treasure.hand} rounds={save.treasure.rounds}
    durationScale={durationScale} onStart={startVault} onMove={chooseTreasure}/>
  </div>:<div id="plinko-panel" role="region" aria-labelledby="game-title">
   <PlinkoTable balance={displayedBalance} rounds={save.plinko.rounds.slice(plinkoIds.size)}
    pending={plinkoBatches} lastDrop={lastPlinko} durationScale={durationScale}
    onDrop={dropPlinko} onLanded={onPlinkoLanded}/>
  </div>}
   </>}
 <BalanceChart save={save} points={save.balanceHistory.filter(point=>point.id!==reveal?.round.id&&point.id!==blackjackResult.current?.id&&point.id!==baccaratResult.current?.id&&point.id!==addedResult.current?.round.id&&!plinkoIds.has(point.id))}/>
 <BackupTools book={book} disabled={spinning||gameAnimating} damaged={damaged} storageError={storageError}
  notify={setToast} replace={next=>{
    const error=changeProfiles(()=>next,true,true);
    if(error)setToast(error);
  }}/>
 </main><footer><span className="footer-brand">MAISON ROYALE</span><span>{gameTabs.length} игр · Виртуальные фишки · 100% локально</span><span>Играйте ради удовольствия <span className="age">18+</span></span></footer>
 <AnimatePresence>{toast&&<motion.div role="status" className="toast" initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:10}}><Sparkles size={18}/><span>{toast}</span><button aria-label="Закрыть уведомление" onClick={()=>setToast('')}><X size={16}/></button></motion.div>}</AnimatePresence>
 <AnimatePresence>{modal&&<motion.div className={`modal-backdrop ${royalOpen?'royal-backdrop':''}`} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>{setModal(null);setReset(false);}}><motion.section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="modal-title" className={`modal ${royalOpen?'royal-full':['admin','tables','shop','club','tournament','history'].includes(modal)?'wide':''}`} data-royal-hall={royalOpen?lounge.appearance.hall:undefined} data-royal-light={royalOpen?lounge.appearance.light:undefined} data-royal-felt={royalOpen?lounge.appearance.felt:undefined} data-royal-cards={royalOpen?lounge.appearance.cards:undefined} initial={{scale:.96,y:15}} animate={{scale:1,y:0}} onClick={e=>e.stopPropagation()}><button className="modal-close icon-button" onClick={()=>{setModal(null);setReset(false);}} aria-label="Закрыть"><X size={20}/></button><div className="eyebrow">{royalOpen?'MAISON ROYALE / ROYAL CLUB':'MAISON ROYALE'}</div><h2 id="modal-title">{isLoungeTab(modal)?loungeTitles[modal]:modal==='tables'?'Выберите стол':modal==='tournament'?'Вечер с друзьями':modal==='shop'?'Магазин':modal==='club'?'Мой клуб':modal==='balance'?'Ваши фишки':modal==='history'?'История ставок':modal==='stats'?'Статистика игры':modal==='withdraw'?'Вывод фишек':modal==='settings'?'Настройки':modal==='profiles'?'Профили':modal==='admin'?'Админ-панель':gameInfo.rules}</h2>
 {modal==='tables'&&<div className="table-menu" onKeyDown={e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const buttons=Array.from(e.currentTarget.querySelectorAll('button'));
    const index=buttons.indexOf(e.target as HTMLButtonElement);
    const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    buttons[next]?.focus();
   }}>{gameTabs.map(({id,label,icon})=>
   <button key={id} className="club-btn" aria-pressed={id===save.activeGame} onClick={()=>{chooseGame(id);setModal(null);}}>
    <span aria-hidden="true">{icon}</span>{label}
   </button>)}</div>}
 {modal==='club'&&<Member profile={profile} openShop={()=>setModal('shop')}/>}
 {modal==='shop'&&<Shop save={save} buy={buy}/>}
 {isLoungeTab(modal)&&<LogicLounge tab={modal} data={lounge}
  names={[profile.name,...profiles.filter(p=>p.id!==profile.id).map(p=>p.name)]} onTab={setModal}
  update={fn=>{const s=getSave();return commit({...s,club:{...s.club,lounge:fn(s.club.lounge??newLounge())}},true)}}/>}

 {modal==='tournament'&&<TournamentPanel contest={save.club.tournament} speed={durationScale} audio={save.sound}
   names={[profile.name,...profiles.filter(p=>p.id!==profile.id).map(p=>p.name)]}
   update={tournament=>{
    const s=getSave();
    return commit({...s,club:{...s.club,tournament}},true);
   }}/>}
 {modal==='profiles'&&<ProfilePicker profiles={profiles} activeId={profile.id}
  onSelect={id=>profileChange(book=>selectProfile(book,id))}
  onCreate={details=>createProfile(details,true).error} onAdmin={()=>setModal('admin')}/>}
 {modal==='admin'&&<ProfileAdmin profiles={profiles} activeId={profile.id} onBack={()=>setModal('profiles')}
  onCreate={details=>createProfile(details,false)}
  onEdit={(id,details)=>profileChange(book=>editProfile(book,id,details))}
  onAdjust={(id,delta)=>profileChange(book=>adjustProfileBalance(book,id,delta))}
  onDelete={id=>profileChange(book=>removeProfile(book,id))} onExport={exportSave}/>}
 {modal==='settings'&&<section className="playback-settings" aria-label="Настройки анимации">
  <label htmlFor="animation-speed">Скорость анимаций
   <select id="animation-speed" value={save.animationSpeed} disabled={spinning||gameAnimating} onChange={e=>commit({...getSave(),animationSpeed:e.target.value as Save['animationSpeed']})}>
    <option value="slow">Спокойная</option><option value="normal">Обычная</option><option value="fast">Быстрая</option>
   </select>
  </label>
  <span>Для всех игр. Учитывается системное уменьшение движения.</span>
  {(['effects','music'] as const).map(key=><label key={key}>{key==='effects'?'Эффекты':'Джаз'} · {save.club[key]}%
    <input type="range" min="0" max="100" step="5" value={save.club[key]} onChange={event=>{
      const s=getSave();
      commit({...s,club:{...s.club,[key]:+event.target.value}},true);
    }}/>
  </label>)}
  <span>{save.sound?'Музыка и эффекты работают без интернета.':'Звук выключен кнопкой в шапке.'}</span>
 </section>}
 {modal==='withdraw'&&withdrawalImage&&<Withdrawal balance={save.balance} imageSrc={withdrawalImage} onWithdraw={withdrawBalance} onClose={()=>setModal(null)}/>}
 {modal==='balance'&&<><p>Виртуальная валюта для вашей игры. Без платежей и реальных денег.</p><div className="modal-balance">{readableMoney(displayedBalance)} <small>фишек</small></div><div className="topup-options">{[1000,5000,10000,50000].map(n=><button disabled={spinning||gameAnimating} key={n} onClick={()=>addBalance(BigInt(n))}>+ {money(n)}</button>)}</div><form className="custom-topup" onSubmit={e=>{e.preventDefault();addBalance(parseMoneyInput(custom));}}><input aria-label="Своя сумма пополнения" type="text" inputMode="numeric" placeholder="Своя сумма" value={custom} onChange={e=>setCustom(e.target.value)}/><button className="gold-button" disabled={spinning||gameAnimating||!custom}>Пополнить баланс</button></form>{withdrawalImage&&<button className="balance-withdraw-button" disabled={spinning||gameAnimating} onClick={openWithdrawal}><ArrowUpRight size={16}/> Вывести фишки</button>}<div className="reset-area">{reset?<><p>Вернуть баланс к 10 000? Текущие ставки будут сняты. История сохранится.</p><button className="danger-button" disabled={spinning||gameAnimating||activeHand} onClick={()=>{const s=getSave();if(hasActiveHand(s))return;if(!commit(recordBalance(s,{...s,balance:initial().balance,bets:[]},'reset'),true))return;setReset(false);setModal(null);setToast('Баланс сброшен до 10 000 фишек.');}}>Да, сбросить баланс</button><button className="text-button" onClick={()=>setReset(false)}>Отмена</button></>:<button className="text-button" disabled={spinning||gameAnimating||activeHand} onClick={()=>setReset(true)}>Сбросить баланс</button>}</div></>}
 {modal==='history'&&<>{!rounds.length?<div className="empty-state"><History size={32}/><h3>Ваш первый раунд впереди</h3><p>Поставьте фишки на поле и запустите колесо.</p></div>:<><div className="history-strip">{rounds.slice(0,20).map(r=><span key={r.id} className={`result-number ${color(r.number)}`}>{r.number}</span>)}</div><div className="history-table-scroll"><table><thead><tr><th>Дата и время</th><th>Ставка</th><th>Число / цвет</th><th>Возврат</th><th>Итог</th></tr></thead><tbody>{rounds.map(r=><tr key={r.id}><td>{new Date(r.date).toLocaleString('ru-RU')}</td><td title={r.bets.map(b=>`${betName(b.id)}: ${b.amount}`).join(', ')}>{money(r.stake)}</td><td><span className={`number-dot ${color(r.number)}`}>{r.number}</span> {colorName(r.number)}</td><td>{money(r.payout)}</td><td className={r.net>0n?'positive':r.net<0n?'negative':''}>{r.net>0n?'+':''}{money(r.net)}<small className="outcome">{r.net>0n?'Выигрыш':r.net<0n?'Проигрыш':'Возврат ставки'}</small></td></tr>)}</tbody></table></div><p className="small-muted">Возврат включает выигрыш и номинал сыгравших ставок. Итог = возврат − все ставки раунда.</p></>}</>}
 {modal==='stats'&&<><div className="full-stats">{[['Всего спинов',rounds.length],['Количество ставок',rounds.reduce((s,r)=>s+r.bets.length,0)],['Победных раундов',rounds.filter(r=>r.net>0n).length],['Проигрышных раундов',rounds.filter(r=>r.net<0n).length],['Раундов без изменения',rounds.filter(r=>r.net===0n).length],['Сумма всех ставок',rounds.reduce((s,r)=>s+r.stake,0n)],['Сумма всех возвратов',rounds.reduce((s,r)=>s+r.payout,0n)],['Чистый итог',net],['Самый крупный выигрыш (чистый)',largestWin]].map(([label,value])=><div key={label}><span>{label}</span><strong>{typeof value==='string'?value:readableMoney(value)}</strong></div>)}</div><p className="small-muted">Одна ставка — одна установленная фишка. Статистика рассчитывается по сохранённой истории (до 10 000 раундов). Сумма возвратов включает номинал выигравших ставок.</p></>}
 {modal==='rules'&&(save.activeGame!=='roulette'&&save.activeGame!=='blackjack'&&save.activeGame!=='baccarat')&&<AddedGameRules game={save.activeGame}/>}
 {modal==='rules'&&save.activeGame==='baccarat'&&<div className="rules-content"><p>Выберите, кто окажется ближе к 9: Игрок, Банкир или Ничья. Вы только делаете ставку: карты добираются автоматически по правилам Punto Banco.</p><p>Туз — 1 очко, карты от 2 до 9 — по номиналу, десятки и картинки — 0. Учитывается последняя цифра суммы: 17 даёт 7. При начальных 8 или 9 обе руки останавливаются.</p><div className="full-stats"><div><span>Победа Игрока</span><strong>1:1</strong></div><div><span>Победа Банкира</span><strong>0,95:1</strong></div><div><span>Ничья</span><strong>8:1</strong></div></div><p>Выигравшая ставка тоже возвращается. С победы Банкира удерживается комиссия 5% от выигрыша: ставка 100 вернёт 195. При ничьей ставки на Игрока и Банкира возвращаются. Ставки от 20 и кратны 20 — все расчёты точные, без округления.</p><p>Игрок добирает при 0–5, стоит на 6–7. Если Игрок стоит, Банкир добирает при 0–5. Иначе Банкир добирает при 0–2 всегда; при 3 — кроме третьей карты Игрока 8; при 4 — на 2–7; при 5 — на 4–7; при 6 — на 6–7; на 7 стоит.</p><p>Каждый раунд использует заново перемешанные шесть колод. Результат сохраняется до анимации и не зависит от её скорости. При перезагрузке принятый раунд будет показан сразу, повторной выплаты не будет.</p></div>}
 {modal==='rules'&&save.activeGame==='blackjack'&&<div className="rules-content"><p>Цель — набрать больше очков, чем дилер, не превысив 21. Карты от 2 до 10 стоят свой номинал, валет, дама и король — 10. Туз считается за 1 или 11, выбирается лучший допустимый итог.</p><p>«Ещё» добавляет карту. «Хватит» завершает ход. «Удвоить» добавляет ещё одну такую же ставку, даёт одну карту и передаёт ход дилеру; доступно только на первых двух картах при достаточном балансе.</p><div className="full-stats"><div><span>Блэкджек: туз и карта на 10</span><strong>3:2</strong></div><div><span>Обычная победа</span><strong>1:1</strong></div><div><span>Ничья</span><strong>Возврат ставки</strong></div></div><p>Ставки от 2 фишек и кратны 2, чтобы выплата 3:2 всегда была целой. Дилер добирает до 17 и останавливается на любых 17, в том числе с тузом. При переборе игрок проигрывает сразу.</p><p>Каждая раздача начинается с новой перемешанной колоды из 52 карт. Сплит и страховка не предусмотрены. Незавершённая раздача сохраняется и продолжается после перезагрузки; сменить игру можно после её завершения.</p></div>}
 {modal==='rules'&&save.activeGame==='roulette'&&<div className="rules-content"><p>Выберите номинал фишки и нажмите на число или зону. Можно сделать несколько ставок. Сумма сразу резервируется из баланса. При включённом автозапуске колесо начнёт вращение через 7 секунд после первой ставки. Дополнительные ставки не продлевают отсчёт. Можно запустить его раньше кнопкой «Крутить». Очистка ставок отменяет таймер. После раунда ставки автоматически не повторяются.</p><div className="full-stats">{[['Одно число','35:1'],['Красное / чёрное','1:1'],['Чёт / нечёт','1:1'],['1–18 / 19–36','1:1'],['12 чисел / колонка','2:1']].map(([a,b])=><div key={a}><span>{a}</span><strong>{b}</strong></div>)}</div><p>При выигрыше возвращается и сама ставка: например, 100 на число дают 3 600 фишек возврата. Ставки на 0 и 00 независимы: каждый зелёный сектор выигрывает только при ставке на него. На обоих зеро проигрывают все внешние ставки.</p><p>Результат выбирается через криптографический генератор браузера. У каждого числа вероятность 1/38; преимущество казино — 5,26%. Ставки на соседние числа (сплиты, улицы и каре) не предусмотрены этим полем.</p><p>Своя сумма — любое положительное целое число в пределах доступного баланса. All In выбирает весь свободный баланс для следующего нажатия на поле; уже сделанные ставки остаются.</p><p>Фиксированного потолка баланса нет. Любая ставка и выигрыш рассчитываются целыми фишками без округления. Данные хранятся в этом браузере; экспортируйте JSON для резервной копии. При закрытии вкладки во время вращения принятый раунд будет рассчитан при следующем открытии.</p></div>}
 </motion.section></motion.div>}</AnimatePresence></div>;
}
