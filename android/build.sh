#!/bin/bash
# Baut die Android-App ohne Gradle. Aufruf:
#   ANDROID_HOME=… TIDE_KEY=/pfad/zum/schluessel.jks TIDE_PASS_FILE=/pfad/zum/passwort android/build.sh 1 1.0
# Mit TIDE_DEBUG=1 lässt sich die Seite in der App von einem Rechner aus untersuchen.
# Der Schlüssel gehört nie in dieses Repository. Updates brauchen immer denselben Schlüssel und eine höhere Nummer.
set -euo pipefail
CODE=${1:?Nummer fehlt}; NAME=${2:?Version fehlt}
cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
JAR=$ANDROID_HOME/platforms/android-35/android.jar
O=build; rm -rf $O; mkdir -p $O/{classes,dex,assets/www}
cp -r ../index.html ../style.css ../js ../vendor $O/assets/www/
rm $O/assets/www/js/fig_demo.js
# In der App gibt es kein navigator.share; hier wird das Teilen-Menü von Android eingehängt.
sed -i 's|<head>|<head><script>navigator.share=async d=>TideApp.share(d.url)</script>|' $O/assets/www/index.html
grep -q TideApp $O/assets/www/index.html
"$BT/aapt2" compile --dir res -o $O/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A $O/assets --min-sdk-version 26 --target-sdk-version 35 ${TIDE_DEBUG:+--debug-mode} \
  --version-code "$CODE" --version-name "$NAME" -o $O/base.apk $O/res.zip
javac -encoding UTF-8 -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d $O/classes $(find java -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output $O/dex $(find $O/classes -name '*.class')
(cd $O/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 $O/base.apk $O/aligned.apk
"$BT/apksigner" sign --ks "$TIDE_KEY" --ks-pass "file:$TIDE_PASS_FILE" --out "$O/Tidenlicht-$NAME.apk" $O/aligned.apk
"$BT/apksigner" verify --print-certs "$O/Tidenlicht-$NAME.apk"
echo "fertig: android/$O/Tidenlicht-$NAME.apk"
