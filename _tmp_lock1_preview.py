import io, os
root = os.path.dirname(os.path.abspath(__file__))
src = io.open(os.path.join(root, 'newton.html'), 'r', encoding='utf-8').read()
inject = '''<script>
(function(){
  var tries=0;
  var t=setInterval(function(){
    tries++;
    if(window.__gameNewton){
      clearInterval(t);
      try{ window.__gameNewton.focusView('lock1', true); }
      catch(e){ document.title='PREVIEW ERROR: '+e.message; }
    } else if(tries>80){ clearInterval(t); document.title='PREVIEW TIMEOUT'; }
  },50);
})();
</script>
'''
io.open(os.path.join(root, '_preview_lock1.html'), 'w', encoding='utf-8', newline='\n').write(src.replace('</body>', inject + '</body>'))
print('ok')
