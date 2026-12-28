import { describe,it,expect } from 'vitest';
import {appearances,parseLounge,newLounge,defaultAppearance,type Appearance} from './lounge';
import {royalPresets,activePreset,presetAppearance,originalInterior,updateInteriorOption,interiorLabels,interiorPalette} from './royal-interior';

describe('logical lounge interior presets',()=>{
 it('three distinct stable presets are valid persisted appearances',()=>{
  expect(royalPresets.map(p=>p.id)).toEqual(['emerald','midnight','burgundy']);
  for(const p of royalPresets){
   const value=presetAppearance(p.id);
   expect(parseLounge({...newLounge(),appearance:value}).appearance).toEqual(value);
   expect(activePreset(value)).toBe(p.id);
   expect(Object.keys(value)).toHaveLength(4);
  }
  expect(new Set(royalPresets.map(p=>JSON.stringify(p.appearance))).size).toBe(3);
 });
 it('returns copies and exact manual option edits do not mutate state',()=>{
  const preset=presetAppearance('emerald');
  const next=updateInteriorOption(preset,'light','bright');
  expect(next).toEqual({...preset,light:'bright'});
  expect(preset.light).toBe('normal');
  expect(activePreset(next)).toBe(null);
  expect(activePreset(presetAppearance('emerald'))).toBe('emerald');
  expect(originalInterior()).toEqual(defaultAppearance);
  expect(originalInterior()).not.toBe(defaultAppearance);
 });
 it('every legacy option has both label and preview color, invalid options rejected',()=>{
  for(const key of Object.keys(appearances) as (keyof Appearance)[]){
   for(const option of appearances[key]){
    expect(interiorLabels[key][option]).toBeTruthy();
    expect(interiorPalette[key][option]).toMatch(/^#[0-9a-f]{6}$/i);
   }
  }
  expect(interiorLabels.hall.amber).toBe('Янтарь');
  expect(()=>updateInteriorOption(defaultAppearance,'hall','invalid' as Appearance['hall'])).toThrow();
 });
 it('does not alter completion records, contests or room data when selecting appearance',()=>{
  const old=newLounge();
  const next=parseLounge({...old,appearance:presetAppearance('burgundy')});
  expect(next.completed).toEqual(old.completed);
  expect(next.contest).toBe(old.contest);
  expect(next.rooms).toEqual(old.rooms);
  expect(next.archive).toEqual(old.archive);
 });
});
