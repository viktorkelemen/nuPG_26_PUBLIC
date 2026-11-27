// Delay values are successive Classic trigger delays in milliseconds.
export const patches=[
  {name:'Classic train',wave:'SineDelicateHarmonics',env:'Hann48',rate:8,
    chains:[[180,.85,0,0],[360,.48,-.5,0],[720,.3,.5,0]]},
  {name:'Rim triplet',wave:'909RimFragmentPos',env:'Hann48',rate:4,
    chains:[[85,1,-.7,0],[125,.8,0,38],[190,.65,.7,38]]},
  {name:'Glass buzz',wave:'Bellsyn',env:'TwoHannFading',rate:110,
    chains:[[190,.85,0,0],[471,.6,-.45,0],[733,.45,.45,0]]},
  {name:'Sieved hats',wave:'909HatFragment',env:'HannTail',rate:12,
    steps:[1,4,7,9,12,15],channel:1,center:0,
    chains:[[95,.95,0,0],[215,.45,0,7],[430,.3,0,4]]},
  {name:'Vowel drone',wave:'7formant82340',env:'Hann48',rate:68,
    chains:[[75,1,0,0],[142,.6,-.4,0],[263,.38,.4,0]]}
];
