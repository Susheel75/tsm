import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    HttpClientModule,
    RouterModule
  ],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  loginForm: FormGroup;
  isLoading = false;
  // toast state
  toastVisible = false;
  toastMessage = '';
  toastTimeout: any = null;
  toastType: 'success' | 'danger' = 'success';

  constructor(private fb: FormBuilder, private http: HttpClient, private router: Router) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }



  onSubmit() {
    if (this.loginForm.valid) {
      this.isLoading = true;
      const apiUrl = 'http://localhost:8083/api/auth/login';

      this.http.post(apiUrl, this.loginForm.value).subscribe({
        next: (response: any) => {
          console.log('Login successful:', response);

          // attempt to extract a user object from common response shapes
          const userObj = response?.user || response?.data?.user || response?.data || response?.userData || null;
          let name = this.loginForm.value.email;
          try {
            if (userObj) {
              // persist full user object for later identification
              localStorage.setItem('user', JSON.stringify(userObj));
              name = userObj.name || userObj.username || userObj.email || name;
            } else if (response?.name || response?.username || response?.email) {
              name = response.name || response.username || response.email || name;
            }
            localStorage.setItem('username', name);
          } catch (e) {
            console.warn('Could not persist username/user', e);
          }

          this.isLoading = false;
          this.showToast('Login successful', 'success', 1400);
        },
        error: (error) => {
          console.error('Login error:', error);
          this.showToast('Login failed. Please check your credentials.', 'danger', 2500);
          this.isLoading = false;
        }
      });
    } else {
      this.loginForm.markAllAsTouched();
    }
  }

  onReset() {
    this.loginForm.reset();
  }

  onBack() {
    this.router.navigate(['/home']);
  }

  closeModal() {
    // kept for compatibility but delegate to toast dismiss
    this.dismissToast();
  }

  showToast(message: string, type: 'success' | 'danger' = 'success', duration = 1000) {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    this.toastType = type;
    this.toastMessage = message;
    this.toastVisible = true;
    this.toastTimeout = setTimeout(() => {
      this.dismissToast(true);
    }, duration);
  }

  dismissToast(navigate = false) {
    this.toastVisible = false;
    this.toastMessage = '';
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    if (navigate) {
      this.router.navigate(['/dashboard']);
    }
  }
}


