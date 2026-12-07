import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export const promoFps = 24;
export const beatFrames = 6 * promoFps;
export const beats = [
  {title:'Post your harvest', copy:'Add a photo, set a price, and publish your listing.', file:'post.png'},
  {title:'Find a local seller', copy:'Browse listings from farmers in your area.', file:'browse.png'},
  {title:'Send an offer', copy:'Message the seller. Then send the price, quantity, and pickup terms.', file:'offer.png'},
  {title:'Agree on the deal', copy:'Both sides can see when an offer is accepted.', file:'agreed.png'},
  {title:'Agri Buddy', copy:'Open the market and make your first deal. It’s free.', file:'mascot.png'}
];

const asset = (name: string) => staticFile('agribuddy/' + name);

function Beat({index}: {index:number}) {
  const {title, copy, file} = beats[index];
  const {width, height} = useVideoConfig();
  const frame = useCurrentFrame();
  const portrait = height > width;
  const end = index === beats.length - 1;
  const enter = interpolate(frame,[0,14],[24,0],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{background:'#153b29', color:'#fff7dc', fontFamily:'Agri DM, sans-serif', overflow:'hidden'}}>
    <style>{`@font-face { font-family: 'Agri DM'; src: url('${staticFile('dm-sans.woff2')}') }
      @font-face { font-family: 'Agri DM'; src: url('${staticFile('dm-sans-bold.woff2')}'); font-weight: 700 }`}</style>
    <Img src={staticFile('hero.webp')} style={{width,height,objectFit:'cover',opacity:.26}} />
    <AbsoluteFill style={{background:'linear-gradient(105deg,#0f2e21d9,#153b2990 62%,#41592982)'}} />
    <AbsoluteFill style={{display:'flex', flexDirection:portrait?'column':'row', justifyContent:'center', alignItems:'center',
      gap:portrait?15:45, padding:portrait?36:52, transform:`translateY(${enter}px)`}}>
      <div style={{width:portrait?'100%':470, minWidth:0, display:'flex',flexDirection:'column',alignItems:end && portrait?'center':'flex-start'}}>
        {!end && <div style={{display:'flex',alignItems:'center',gap:12,fontSize:portrait?25:28,fontWeight:700,color:'#f4e3a7'}}>
          <Img src={asset('mascot.png')} style={{width:65,height:65,objectFit:'contain'}}/> Agri Buddy
        </div>}
        <h1 style={{fontSize:portrait?53:66,lineHeight:1.01,letterSpacing:'-.04em',margin:'9px 0 12px'}}>{title}</h1>
        <p style={{fontSize:portrait?25:28,lineHeight:1.25,margin:'0 0 10px',color:'#fff8e3'}}>{copy}</p>
        {end && <div style={{color:'#f4e3a7',fontWeight:700,fontSize:portrait?23:29}}>phil-agribuddy.web.app</div>}
        {end && <Img src={asset('open.png')} style={{width:portrait?110:138,height:portrait?110:138,marginTop:14,background:'#fff',padding:4}}/>}
      </div>
      <Img src={asset(file)} style={end
        ? {width:portrait?375:470,height:portrait?375:470,objectFit:'contain'}
        : {height:portrait?694:608,width:portrait?381:334,objectFit:'contain',borderRadius:22,
          outline:'3px solid #f4e3a7',boxShadow:'0 15px 46px #091d14aa'}}/>
    </AbsoluteFill>
    {!end && <div style={{position:'absolute',bottom:portrait?17:12,left:portrait?37:52,color:'#fff7dc',fontSize:16}}>
      App demonstration
    </div>}
  </AbsoluteFill>;
}

export function AgriBuddyPromo() {
  return <AbsoluteFill>
    {beats.map((beat,index) => <Sequence key={beat.title} name={beat.title} from={index*beatFrames} durationInFrames={beatFrames}>
      <Beat index={index}/>
      <Audio src={asset(`narration-${index}.m4a`)}/>
    </Sequence>)}
  </AbsoluteFill>;
}
