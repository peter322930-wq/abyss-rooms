"""Isolated economic regression. Never use the configured player database."""
import json, os, sys, pathlib, tempfile, time
base = pathlib.Path(__file__).resolve().parent
tmp = tempfile.TemporaryDirectory()
for k in ('DATA','LOG','BOARD','RUNS','COMM_DB','DAILY','SURVEY','REF'):
    os.environ['ABYSS_'+k] = os.path.join(tmp.name,k)
sys.path.insert(0,str(base))
import abyss_api as a
def req(op,**data):
    class H:
        def ip(self):return '127.0.0.1'
        def body(self,*args,**kwargs):return data
        def json_out(self,code,obj):return code,obj
    return a.handle(H(),'/api/abyss/'+op)
c,new=req('new')
assert c==200
acct=new['acct']
assert req('forge',acct=acct,act='craft',id='halo',gear=500,core=500,now=1)[0]==400
m={'farm':{'bag':{'grain':1},'plots':[{'c':'grain','t':int(time.time())}]} , 'forge':{'plans':{'halo':1},'gear':12,'core':1,'sand':2}}
now=int(time.time())
def action(k,at=0,**extra):
    return a._forge_act(m,dict(act=k,id='halo',**extra),now+at)
assert action('craft',sec=0) and m['forge']['job']['end']==now+300
assert not action('craft') and not action('collect',299)
assert action('rush') and not action('rush')
assert action('collect') and not action('collect')
assert action('grow',plot=0) and not action('grow',plot=0)
assert action('equip') and a._forge(m)['weapon']=='halo'
for flag in ({'daily':1},{'diff':'ultra'},{'mod':1}):
    test={}
    a._forge_rewards(test,flag,{'bosses':1000,'kills':100000},300,3,3)
    assert not test
test={}
a._forge_rewards(test,{'ordinal':4},{'bosses':500,'kills':99999,'elites':99999},330,3,3)
assert test['forge']['gear']<=192 and test['forge']['core']<=18
assert test['forge']['sand']==11 and 4<=len(test['forge']['plans'])<=5
for depth, guardians, ghosts, sand in [(1,0,0,0),(2,1,0,1),(3,3,1,11),(4,3,1,11),(6,6,2,22)]:
    m = {}
    a._forge_rewards(m,{'sys':1,'endless':True,'ordinal':4},
                     {'bosses':99,'guardRooms':guardians,'ghostKills':ghosts},360,depth,ghosts*3)
    assert m['forge']['sand']==sand, (depth,m)
print('PASS isolated API, timers, first clears, caps, exclusions')
