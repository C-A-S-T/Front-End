import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import AuthLayout, { PrimaryButton } from '../components/AuthLayout';
import AuthField from '../components/AuthField';
import { login } from '../api/auth';
export default function Login(){
  const nav=useNavigate();const location=useLocation();
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');
  const [remember,setRemember]=useState(false);const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  async function submit(e){ e.preventDefault();
    if(!/^\S+@\S+\.\S+$/.test(email)){setError('올바른 이메일 주소를 입력해 주세요.');return;}
    if(!password.trim()){setError('비밀번호를 입력해 주세요.');return;}
    setError('');setLoading(true);
    try{
      await login(email.trim(),password,remember);
      // 로그인이 필요해서 튕겨 왔던 화면이 있으면 그쪽으로 돌려보냄
      // 그 외에는 '무엇을 조사해 볼까요?' 시작 화면으로
      const to=location.state?.from||'/research';
      if(to==='/research'){sessionStorage.removeItem('cast-question');sessionStorage.setItem('cast-new-research','true');}
      nav(to,{replace:true});
    }catch(err){setError(err.message);}
    finally{setLoading(false);}
  }
  return <AuthLayout step={1}>
    <section className="auth-login-content">
      <h1>로그인</h1><p className="auth-description">계정에 로그인하여 C.A.S.T를 이용해 보세요.</p>
      {location.state?.expired&&<div className="auth-error" role="alert">로그인이 만료되었습니다. 다시 로그인해 주세요.</div>}
      <form onSubmit={submit} className="auth-login-form">
        <AuthField type="email" id="login-email" autoComplete="username" placeholder="아이디 (이메일)" value={email} onChange={setEmail}/>
        <AuthField type="password" id="login-password" autoComplete="current-password" placeholder="비밀번호" value={password} onChange={setPassword}/>
        <div className="auth-options"><label className="checkbox-line"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>로그인 상태 유지</label></div>
        {error&&<div className="auth-error" role="alert">{error}</div>}
        <PrimaryButton type="submit" disabled={loading}>{loading?'로그인 중…':'로그인'}</PrimaryButton>
      </form>
      <div className="auth-signup-area"><div className="auth-separator"/><p>계정이 없으신가요?</p><Link className="auth-outline" to="/signup/terms">회원가입</Link></div>
    </section>
  </AuthLayout>;
}
