#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
@interface Handler : NSObject <WKNavigationDelegate,WKScriptMessageHandler>
@end
@implementation Handler
-(void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)nav{
  [view evaluateJavaScript:@"(()=>{const s=document.querySelector('[data-report-tools]').shadowRoot;const [edit,save]=s.querySelectorAll('button');if(!save.hidden)throw Error('mode');edit.click();const n=document.querySelector('h1 report-text');if(!n.isContentEditable)throw Error('locked');n.textContent='WebKit 42';n.dispatchEvent(new Event('input',{bubbles:true}));save.click();const report=()=>{if(save.disabled&&edit.disabled)return;const value=s.querySelector('output').textContent;window.webkit.messageHandlers.done.postMessage(value.includes('已保存')?'ok':'failed')};const o=new MutationObserver(report);o.observe(s,{subtree:true,attributes:true,childList:true})})()" completionHandler:^(id obj,NSError *err){if(err){NSLog(@"Error %@",err.localizedDescription);exit(2);}}];
}
-(void)userContentController:(WKUserContentController *)u didReceiveScriptMessage:(WKScriptMessage *)message{
  exit([message.body isEqual:@"ok"]?0:3);
}
@end
int main(int argc,char *argv[]){
 @autoreleasepool{
   [NSApplication sharedApplication];
   [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
   Handler *delegate=[[Handler alloc] init];
   WKWebViewConfiguration *cfg=[[WKWebViewConfiguration alloc] init];
   cfg.websiteDataStore=[WKWebsiteDataStore nonPersistentDataStore];
   [cfg.userContentController addScriptMessageHandler:delegate name:@"done"];
   WKWebView *view=[[WKWebView alloc] initWithFrame:NSMakeRect(0,0,1100,800) configuration:cfg];
   view.navigationDelegate=delegate;
   [view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:[NSString stringWithUTF8String:argv[1]]]]];
   dispatch_after(dispatch_time(DISPATCH_TIME_NOW,12*NSEC_PER_SEC),dispatch_get_main_queue(),^{exit(4);});
   [NSApp run];
   (void)view.URL;
 }
 return 5;
}
