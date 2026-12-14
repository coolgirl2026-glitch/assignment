import {
  AirVent, Bath, BatteryCharging, BookOpen, Car, Cctv, Dumbbell, Refrigerator, ShowerHead,
  Sparkles, Tv, WashingMachine, Wifi, CircleCheck,
} from 'lucide-react';

const ICONS = {
  wifi: Wifi,
  ac: AirVent,
  laundry: WashingMachine,
  'power-backup': BatteryCharging,
  housekeeping: Sparkles,
  cctv: Cctv,
  'hot-water': ShowerHead,
  'attached-bathroom': Bath,
  parking: Car,
  gym: Dumbbell,
  'study-table': BookOpen,
  tv: Tv,
  refrigerator: Refrigerator,
};

export const facilityIcon = (value) => ICONS[value] || CircleCheck;
