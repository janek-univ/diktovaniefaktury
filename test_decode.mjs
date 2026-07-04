import { decode } from 'bysquare';

const str = '0807Q000ES9D8H21I1H3NF8I75J953JEC6PC9L85P9DMRJVQL65SMQID90COQBMKO3J6P64L2L9SHP503JVFO15BR7REJ5M1AMTIUKLHBKIM25LISRC3V27SSH33FT0Q45JOCLP2BJNOLMGSGJMBSJ8Q8UD7VVNNIKC00';

try {
    const decoded = decode(str);
    console.log(JSON.stringify(decoded, null, 2));
} catch (e) {
    console.log(e);
}
