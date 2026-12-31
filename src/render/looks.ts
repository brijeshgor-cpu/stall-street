import type { LookId } from '../store';

export interface Look {
  id: LookId; bg: string; grass: string; grass2: string; path: string; pathEdge: string; trunk: string; leaf: string[]; pond: string; pond2: string; wood: string; wood2: string;
  white: string; you: string; lemon: string; rivals: Record<string, string>; skin: string[]; cloth: string[]; hair: string[]; dark: string; board: string; boardText: string;
  sun: string; sunI: number; sunAt: [number, number, number]; sky: string; ground: string; hemi: number; blur: number;
}
const rivals = { budget: '#ef6a5b', premium: '#8a5bb0', careful: '#3b7fb8', bold: '#f08a2c', adaptive: '#2f9a8b' };
export const LOOKS: Record<LookId, Look> = {
  paper: { id: 'paper', bg: '#8fd0d6', grass: '#7fbf86', grass2: '#6bb078', path: '#f6dfae', pathEdge: '#ffffff', trunk: '#b9774a', leaf: ['#3f9a6b', '#57ad6c', '#2f8064', '#8cc063'],
    pond: '#4fb3cf', pond2: '#79cbdc', wood: '#e9b876', wood2: '#c98a4f', white: '#fffdf6', you: '#ffcb2e', lemon: '#ffd21f', rivals,
    skin: ['#f3c9a5', '#a86f47', '#7a4a30', '#e5ab7f'], cloth: ['#ef6a5b', '#3b7fb8', '#f59f3a', '#7a5aa6', '#2f8f83', '#e987a5', '#ffffff'], hair: ['#4a2f27', '#22242e', '#b5652d', '#e2b04a'],
    dark: '#2d5f6b', board: '#17483c', boardText: '#ffffff', sun: '#fff1d6', sunI: 2.75, sunAt: [3, 12, 14], sky: '#eef8ff', ground: '#a9c48f', hemi: 1.8, blur: 3 },
  toy: { id: 'toy', bg: '#b9dcc0', grass: '#9ad492', grass2: '#84c680', path: '#fbe3c0', pathEdge: '#e8c79b', trunk: '#c08a5b', leaf: ['#5dbb7b', '#7fcb6d', '#3fa277', '#a9d861'],
    pond: '#74cbe6', pond2: '#93dbef', wood: '#e2b37d', wood2: '#c48a54', white: '#fffaf2', you: '#ffc93c', lemon: '#ffd83a', rivals: { budget: '#ff7f8e', premium: '#a98be8', careful: '#5fa8ea', bold: '#ff9f4a', adaptive: '#45bfae' },
    skin: ['#ffd3b0', '#b57a50', '#83523a', '#eeb68a'], cloth: ['#ff7f6b', '#4f9be0', '#ffb03b', '#9a7be0', '#36b3a0', '#ff9dbd', '#fff3dd'], hair: ['#5a382c', '#2b2c38', '#c46f33', '#efc05a'],
    dark: '#4d6a72', board: '#2f6b5a', boardText: '#ffffff', sun: '#ffedcf', sunI: 2.1, sunAt: [2, 16, 12], sky: '#eaf4ff', ground: '#d9b98c', hemi: 1.55, blur: 6 },
  ink: { id: 'ink', bg: '#f7b32b', grass: '#f9c440', grass2: '#f2a93b', path: '#fff1cf', pathEdge: '#fff1cf', trunk: '#8c3b2a', leaf: ['#0f7a6c', '#0f7a6c', '#14927c', '#0b6157'],
    pond: '#1f8fc4', pond2: '#5fc0e0', wood: '#e8623a', wood2: '#b93c2a', white: '#fff6df', you: '#ffd92e', lemon: '#ffe03a', rivals: { budget: '#e2412f', premium: '#8a4fa3', careful: '#1f6fb2', bold: '#ee7a22', adaptive: '#12917f' },
    skin: ['#f7c49a', '#a5623c', '#6e3b28', '#e09a68'], cloth: ['#ee4b35', '#2b86cf', '#12917f', '#fff6df', '#ff8a3c', '#f59bb0', '#fff6df'], hair: ['#22264f', '#22264f', '#8c3b2a', '#f2a93b'],
    dark: '#22264f', board: '#22264f', boardText: '#ffd92e', sun: '#fff4d8', sunI: 2.3, sunAt: [2, 16, 12], sky: '#b9bfff', ground: '#8f86dd', hemi: 1.7, blur: 1 },
};
