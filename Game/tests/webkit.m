// Smoke test in an isolated, non-persistent WKWebView on macOS.
// This does not change settings or open tabs in the user's browser.
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

int main(int argc,const char **argv){
  @autoreleasepool{
    if(argc!=2)return 2;
    NSApplication *app=NSApplication.sharedApplication;
    [app setActivationPolicy:NSApplicationActivationPolicyProhibited];
    WKWebViewConfiguration *cfg=[WKWebViewConfiguration new];
    cfg.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
    NSString *source=@"window.addEventListener('error',e=>{window.problem=e.message});";
    [cfg.userContentController addUserScript:[[WKUserScript alloc] initWithSource:source injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    WKWebView *view=[[WKWebView alloc] initWithFrame:NSMakeRect(0,0,1280,720) configuration:cfg];
    NSURL *file=[NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[1]]];
    NSURLComponents *c=[NSURLComponents componentsWithURL:file resolvingAgainstBaseURL:YES];
    c.fragment=@"studio";
    [view loadFileURL:c.URL allowingReadAccessToURL:file];
    __block int status=-1;
    __block BOOL pending=NO;
    NSString *script=@"(function(){"
      "if(window.problem)throw Error(problem);"
      "const s=document.getElementById('status');"
      "if(!s)return null;"
      "if(!document.getElementById('retry').hidden)throw Error(s.textContent);"
      "if(!window.studio)return null;"
      "const {gl,game,eye,held,photo,advance,canvas,readyIn}=studio;"
      "game.tide=15;"
      "const image=photo(144.84,27.65,-22.3,-6,960);"
      "const startZ=eye.z;"
      "eye.foot=studio.heightAt(eye.x,eye.z);"
      "game.phase='walking';game.fixed=true;game.hidden=false;"
      "held.add('KeyW');for(let j=0;j<60;j++)advance(1/60);held.clear();"
      "if(eye.z-startZ<.98||game.clock!==960||game.tide<15.9)throw Error('Movement or clock');"
      "const moved=eye.z-startZ;game.phase='title';"
      "const dark=photo(141,201,8,11,1930);"
      "const err=gl.getError();"
      "if(err||image.length<60000||dark.length<60000||image===dark)throw Error('Render error '+err);"
      "return JSON.stringify({userAgent:navigator.userAgent,size:[canvas.width,canvas.height],readyIn,moved,day:image.length,night:dark.length,err});"
      "})()";
    NSDate *deadline=[NSDate dateWithTimeIntervalSinceNow:28];
    while(status<0&&deadline.timeIntervalSinceNow>0)@autoreleasepool{
      if(!pending){
        pending=YES;
        [view evaluateJavaScript:script completionHandler:^(id result,NSError *error){
          pending=NO;
          if(error){NSLog(@"%@",error);status=1;}
          else if([result isKindOfClass:[NSString class]]){NSLog(@"%@",result);status=0;}
        }];
      }
      [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.1]];
    }
    if(status<0){NSLog(@"Loading timed out: %@",view.URL);return 3;}
    [view stopLoading];
    return status;
  }
}
