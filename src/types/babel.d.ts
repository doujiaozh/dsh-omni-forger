// Babel 子包的本地类型 shim（@babel/traverse 与 @babel/generator 未捆绑 .d.ts）
// 运行时以默认导出使用，统一按 any 处理。
declare module '@babel/traverse' {
  const traverse: any;
  export default traverse;
}
declare module '@babel/generator' {
  const generate: any;
  export default generate;
}
