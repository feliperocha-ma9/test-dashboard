import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateTestDialog } from './create-test-dialog';

describe('CreateTestDialog', () => {
  let component: CreateTestDialog;
  let fixture: ComponentFixture<CreateTestDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateTestDialog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateTestDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
