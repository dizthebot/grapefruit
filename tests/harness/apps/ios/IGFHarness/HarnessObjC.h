#import <Foundation/Foundation.h>

@interface HarnessObjC : NSObject
+ (NSString *)fixtureEcho:(NSString *)input;
- (NSString *)instanceEcho:(NSString *)input;
@end
