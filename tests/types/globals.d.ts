// أنواع ناقصة بس: three وPeer وqrcode بتيجي من vendor/ ومن importmap، مش من npm. any كفاية، المهم باقي الكود.
declare module 'three';
declare module 'three/*';
declare const Peer: any;
declare const qrcode: any;
