const {sin,cos,PI:P,exp}=Math
export const Tide=(u,v)=>{
  const a=2*P*(7*u+.07*sin(v*6)),r=.5+.5*cos(a),line=.5+.5*sin(168*v+8*(u-.5)**2+1.3*cos(a)),edge=exp(-(((v-.92)/.021)**2)),tip=Math.max(0,(v-.84)/.16)
  const n=.14*r+.05*line+.048*sin(359*u+6*v),b=.85*v*v+.1*cos(7*v)
  return [.038+.55*b+n+.21*tip+.22*edge,.26+.52*b+n+.12*tip-.2*edge,.34+.37*b+n-.18*edge,.25*r+.04*line+.07*edge,.36-.1*r,.19,.84+.16*r].map(a=>Math.min(1,Math.max(0,a)))
 }
