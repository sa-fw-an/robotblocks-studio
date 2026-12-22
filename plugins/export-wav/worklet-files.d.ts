// Vite builds the file into one of its own and gives back its address.
declare module '*?worker&url' {
  const address: string;
  export default address;
}
