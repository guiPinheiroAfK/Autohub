// ANEXO do estudo 07: esboços medidos. Não é código do jogo (tracaoFrente ainda não existe em CarroDef).
import { CARRO_TESTE, type CarroDef } from "./carro"
import { MOTOR_TESTE, type MotorDef } from "./motor"
const M=(o:Partial<MotorDef>):MotorDef=>({...MOTOR_TESTE,...o})
const base=CARRO_TESTE
export const CARROS:CarroDef[]=[
 {...base,id:"referencia-hoje",a:1.5,b:1.1,equilibrio:1.1,mu:1.8,circuloNaAssistida:true},
 {...base,id:"i4-dianteira",massa:1060,inercia:1350,a:1.05,b:1.45,altura:0.40,mu:1.75,equilibrio:1.45,cda:0.68,cla:1.4,aeroFrente:0.45,freio:1.9,freioFrente:0.76,esterco:0.6,largura:1.8,comprimento:4.0,tracaoFrente:1,circuloNaAssistida:true,
  motor:M({curva:[[1000,130],[3000,175],[5000,190],[5800,220],[7600,225],[8400,200]],rpmLenta:1000,rpmCorte:8400,rpmSobe:8150,rpmReduz:6900,marchas:[68,102,134,166,200,238],freioMotor:55,troca:0.14})},
 {...base,id:"boxer6-traseiro",massa:1300,inercia:1800,a:1.5,b:1.1,altura:0.40,mu:1.8,equilibrio:1.1,circuloNaAssistida:true,
  motor:M({curva:[[900,240],[2500,360],[4500,440],[6250,470],[7400,440],[7900,400]],rpmCorte:7900,rpmSobe:7650,rpmReduz:6500,marchas:[78,115,153,193,236,285]})},
 {...base,id:"i6-integral",massa:1520,inercia:2350,a:1.22,b:1.40,altura:0.40,mu:1.75,equilibrio:1.3,cda:0.80,cla:2.4,freio:1.85,tracaoFrente:0.4,comprimento:4.6,circuloNaAssistida:true,
  motor:M({curva:[[1000,230],[2000,340],[3500,570],[5500,570],[7000,480],[7800,400]],rpmCorte:7800,rpmSobe:7300,rpmReduz:5800,marchas:[76,114,154,196,240,292],troca:0.18,freioMotor:100})},
 {...base,id:"v8-central",massa:1380,inercia:1750,a:1.45,b:1.25,altura:0.36,mu:1.75,equilibrio:1.14,cda:0.82,cla:3.2,aeroFrente:0.40,circuloNaAssistida:true,largura:2.0,comprimento:4.5,
  motor:M({curva:[[1000,300],[3000,480],[5000,580],[6500,610],[7800,550],[8600,460]],rpmCorte:8600,rpmSobe:8350,rpmReduz:7000,marchas:[92,134,176,220,264,315],troca:0.1})},
 {...base,id:"v12-prototipo",massa:920,inercia:1150,a:1.55,b:1.30,altura:0.30,mu:1.75,equilibrio:1.18,cda:1.05,cla:4.0,aeroFrente:0.44,freio:2.8,freioFrente:0.64,esterco:0.5,largura:2.0,comprimento:4.6,circuloNaAssistida:true,
  motor:M({curva:[[1000,150],[4000,280],[7000,380],[9500,420],[11000,390],[11500,350]],rpmLenta:1500,rpmCorte:11500,rpmSobe:11200,rpmReduz:9600,marchas:[100,140,180,218,258,300],raioRoda:0.33,troca:0.07,freioMotor:80})},
]
