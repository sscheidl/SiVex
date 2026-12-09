# SCORM-1.2-Schemadateien

Diese vier XML-Schemata werden unverändert in das SCORM-Paket (`release/*-scorm12.zip`) gelegt, weil
`imsmanifest.xml` sie über `xsi:schemaLocation` referenziert. Die App selbst verwendet sie nicht.

| Datei | Inhalt | Urheber |
|---|---|---|
| `imscp_rootv1p1p2.xsd` | IMS Content Packaging 1.1.2 | © 2001 IMS Global Learning Consortium, Inc. |
| `imsmd_rootv1p2p1.xsd` | IMS Learning Resource Meta-Data 1.2.1 | IMS Global Learning Consortium, Inc. |
| `adlcp_rootv1p2.xsd` | ADL-Erweiterung für SCORM 1.2 | Advanced Distributed Learning (ADL) |
| `ims_xml.xsd` | `xml:`-Attribute für die IMS-Schemata (ADL-Fassung mit `xsd:string`) | IMS GLC, angepasst durch ADL |

Bezugsquelle: das SCORM-1.2-Musterpaket in
[adaptlearning/adapt-contrib-spoor](https://github.com/adaptlearning/adapt-contrib-spoor/tree/2d8737c2982ee4617c862e7c21e44c31bbd4e7dd/scorm/1.2)
(Stand 2d8737c, Ordner `scorm/1.2`). Es sind die Dateien, die ADL mit SCORM 1.2 veröffentlicht hat und die
üblicherweise jedem SCORM-1.2-Paket beiliegen. Die GPL-Lizenz jenes Repositorys bezieht sich auf dessen
eigenen Code, nicht auf diese Spezifikationsdateien. Copyright-Hinweise in den Dateien bleiben unverändert.

SHA-256:

```
166397a1f52585caac857228cf2b10085a5d07c0612a3d55cb3ed108ce8b028a  adlcp_rootv1p2.xsd
9fdd37742066d2c1324427eebb716f14aabe73d0168dd7632fc494bd7e1b388c  ims_xml.xsd
e45606348d7f517874d70ec102796526a63a85e54a4a1db5e6a5944449674d31  imscp_rootv1p1p2.xsd
83879be70d6bdff1d8788d4efcb12d51380de1b242f1a2a16e271a040dce8a5d  imsmd_rootv1p2p1.xsd
```

Prüfung: Der Pakettest (`tests/e2e/package.spec.ts`) validiert das erzeugte Manifest mit `xmllint` gegen diese
Schemata, wenn `xmllint` vorhanden ist. libxml2 meldet dabei zu `ims_xml.xsd` die bekannte Warnung
„xml namespace URI cannot be the default namespace“; die Validierung des Manifests gelingt trotzdem.
